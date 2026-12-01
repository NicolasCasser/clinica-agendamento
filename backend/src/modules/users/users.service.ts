import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { DataSource, Repository } from 'typeorm';
import {
  BCRYPT_SALT_ROUNDS,
  LOGIN_LOCK_DURATION_MS,
  MAX_FAILED_LOGIN_ATTEMPTS,
} from '../../common/constants/security.constants';
import { AuditAction } from '../../common/enums/audit-action.enum';
import { AuditEntity } from '../../common/enums/audit-entity.enum';
import { normalizeEmail } from '../../common/utils/normalize-email';
import { AuditService } from '../audit/audit.service';
import { SessionsService } from '../sessions/sessions.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { User } from './entities/user.entity';

const USER_WITH_PASSWORD_SELECT = {
  id: true,
  name: true,
  email: true,
  passwordHash: true,
  role: true,
  isActive: true,
  mustChangePassword: true,
  failedLoginAttempts: true,
  lockedUntil: true,
  version: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly repository: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly sessionsService: SessionsService,
    private readonly auditService: AuditService,
  ) {}

  async create(input: CreateUserDto): Promise<User> {
    const email = normalizeEmail(input.email);

    const existing = await this.repository.findOne({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('Já existe um usuário com este e-mail.');
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

    const user = this.repository.create({
      name: input.name.trim(),
      email,
      passwordHash,
      role: input.role,
      isActive: true,
      mustChangePassword: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
    });

    return this.repository.save(user);
  }

  findAll(): Promise<User[]> {
    return this.repository.find({ order: { name: 'ASC' } });
  }

  findById(id: string): Promise<User | null> {
    return this.repository.findOne({ where: { id } });
  }

  findByIdWithPassword(id: string): Promise<User | null> {
    return this.repository.findOne({
      where: { id },
      select: USER_WITH_PASSWORD_SELECT,
    });
  }

  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.repository.findOne({
      where: { email },
      select: USER_WITH_PASSWORD_SELECT,
    });
  }

  verifyPassword(user: User, password: string): Promise<boolean> {
    return bcrypt.compare(password, user.passwordHash);
  }

  async registerSuccessfulLogin(user: User): Promise<void> {
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.updatedAt = new Date();

    await this.repository.save(user);
  }

  async registerFailedLogin(user: User): Promise<void> {
    const attempts = user.failedLoginAttempts + 1;

    user.failedLoginAttempts = attempts;

    if (attempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
      user.lockedUntil = new Date(Date.now() + LOGIN_LOCK_DURATION_MS);
    }

    user.updatedAt = new Date();

    await this.repository.save(user);
  }

  async changePassword(
    userId: string,
    input: ChangePasswordDto,
  ): Promise<void> {
    const user = await this.findByIdWithPassword(userId);

    if (!user) {
      throw new NotFoundException('Usuário não encontrado.');
    }

    const currentPasswordMatches = await bcrypt.compare(
      input.currentPassword,
      user.passwordHash,
    );

    if (!currentPasswordMatches) {
      throw new BadRequestException('Senha atual inválida.');
    }

    user.passwordHash = await bcrypt.hash(
      input.newPassword,
      BCRYPT_SALT_ROUNDS,
    );
    user.mustChangePassword = false;
    user.updatedAt = new Date();

    await this.repository.save(user);
  }

  async resetPassword(
    userId: string,
    temporaryPassword: string,
  ): Promise<void> {
    const user = await this.repository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('Usuário não encontrado.');
    }

    user.passwordHash = await bcrypt.hash(
      temporaryPassword,
      BCRYPT_SALT_ROUNDS,
    );
    user.mustChangePassword = true;
    user.updatedAt = new Date();

    await this.repository.save(user);
  }

  async setActive(
    userId: string,
    isActive: boolean,
    actorId: string,
  ): Promise<User> {
    const now = new Date();

    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(User);

      const user = await repository.findOne({ where: { id: userId } });

      if (!user) {
        throw new NotFoundException('Usuário não encontrado.');
      }

      if (user.isActive === isActive) {
        return user;
      }

      user.isActive = isActive;
      user.updatedAt = now;

      await repository.save(user);

      if (!isActive) {
        await this.sessionsService.revokeAllForUser(user.id, now, manager);

        await this.auditService.record(
          {
            userId: actorId,
            action: AuditAction.AccountDeactivated,
            affectedEntity: AuditEntity.User,
            affectedRecordId: user.id,
          },
          manager,
        );
      }

      return user;
    });
  }
}
