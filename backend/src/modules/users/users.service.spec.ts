import { ConflictException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { DataSource, EntityManager, Repository } from 'typeorm';
import {
  LOGIN_LOCK_DURATION_MS,
  MAX_FAILED_LOGIN_ATTEMPTS,
} from '../../common/constants/security.constants';
import { AuditAction } from '../../common/enums/audit-action.enum';
import { AuditEntity } from '../../common/enums/audit-entity.enum';
import { UserRole } from '../../common/enums/user-role.enum';
import { AuditService } from '../audit/audit.service';
import { SessionsService } from '../sessions/sessions.service';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

function createUser(overrides: Partial<User> = {}): User {
  const user = new User();

  user.id = '0190f000-0000-7000-8000-000000000001';
  user.name = 'Maria Silva';
  user.email = 'maria@clinica.example';
  user.passwordHash = bcrypt.hashSync('senhaAtual123', 4);
  user.role = UserRole.Receptionist;
  user.isActive = true;
  user.mustChangePassword = false;
  user.failedLoginAttempts = 0;
  user.lockedUntil = null;
  user.version = 1;
  user.createdAt = new Date('2026-01-01T00:00:00.000Z');
  user.updatedAt = new Date('2026-01-01T00:00:00.000Z');

  return Object.assign(user, overrides);
}

describe('UsersService', () => {
  let repository: jest.Mocked<Repository<User>>;
  let managerRepository: jest.Mocked<Repository<User>>;
  let manager: EntityManager;
  let dataSource: DataSource;
  let sessionsService: jest.Mocked<SessionsService>;
  let auditService: jest.Mocked<AuditService>;
  let service: UsersService;

  beforeEach(() => {
    repository = {
      create: jest.fn((input: Partial<User>) =>
        Object.assign(new User(), input),
      ),
      save: jest.fn((user: User) => Promise.resolve(user)),
      findOne: jest.fn(),
      find: jest.fn(),
    } as unknown as jest.Mocked<Repository<User>>;

    managerRepository = {
      findOne: jest.fn(),
      save: jest.fn((user: User) => Promise.resolve(user)),
    } as unknown as jest.Mocked<Repository<User>>;

    manager = {
      getRepository: jest.fn(() => managerRepository),
    } as unknown as EntityManager;

    dataSource = {
      transaction: jest.fn(
        (callback: (manager: EntityManager) => Promise<unknown>) =>
          callback(manager),
      ),
    } as unknown as DataSource;

    sessionsService = {
      revokeAllForUser: jest.fn(),
    } as unknown as jest.Mocked<SessionsService>;

    auditService = {
      record: jest.fn(),
    } as unknown as jest.Mocked<AuditService>;

    service = new UsersService(
      repository,
      dataSource,
      sessionsService,
      auditService,
    );
  });

  it('cria conta com e-mail normalizado e senha em hash', async () => {
    repository.findOne.mockResolvedValue(null);

    const user = await service.create({
      name: '  Maria Silva  ',
      email: '  MARIA@Clinica.Example ',
      password: 'senhaTemporaria123',
      role: UserRole.Receptionist,
    });

    expect(user.email).toBe('maria@clinica.example');
    expect(user.name).toBe('Maria Silva');
    expect(user.mustChangePassword).toBe(true);
    expect(await bcrypt.compare('senhaTemporaria123', user.passwordHash)).toBe(
      true,
    );
    expect(user.passwordHash).not.toBe('senhaTemporaria123');
  });

  it('rejeita e-mail já cadastrado', async () => {
    repository.findOne.mockResolvedValue(createUser());

    await expect(
      service.create({
        name: 'Outra Pessoa',
        email: 'maria@clinica.example',
        password: 'senhaTemporaria123',
        role: UserRole.Receptionist,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('bloqueia a conta após cinco falhas consecutivas', async () => {
    const user = createUser({ failedLoginAttempts: 0 });

    await service.registerFailedLogin(user);
    await service.registerFailedLogin(user);
    await service.registerFailedLogin(user);
    await service.registerFailedLogin(user);
    await service.registerFailedLogin(user);

    expect(user.failedLoginAttempts).toBe(MAX_FAILED_LOGIN_ATTEMPTS);
    expect(user.lockedUntil).not.toBeNull();
    expect(user.lockedUntil!.getTime()).toBeGreaterThan(
      Date.now() + LOGIN_LOCK_DURATION_MS - 5000,
    );
    expect(repository.save).toHaveBeenCalledTimes(5);
  });

  it('zera contador e bloqueio após login válido', async () => {
    const user = createUser({
      failedLoginAttempts: 4,
      lockedUntil: new Date(Date.now() - 1000),
    });

    await service.registerSuccessfulLogin(user);

    expect(user.failedLoginAttempts).toBe(0);
    expect(user.lockedUntil).toBeNull();
    expect(repository.save).toHaveBeenCalledWith(user);
  });

  it('desativa conta, revoga sessões e audita na mesma transação', async () => {
    const user = createUser();

    managerRepository.findOne.mockResolvedValue(user);

    const result = await service.setActive(
      user.id,
      false,
      '0190f000-0000-7000-8000-000000000099',
    );

    expect(result.isActive).toBe(false);
    expect(managerRepository.save).toHaveBeenCalledWith(user);
    expect(sessionsService.revokeAllForUser).toHaveBeenCalledWith(
      user.id,
      expect.any(Date),
      manager,
    );
    expect(auditService.record).toHaveBeenCalledWith(
      {
        userId: '0190f000-0000-7000-8000-000000000099',
        action: AuditAction.AccountDeactivated,
        affectedEntity: AuditEntity.User,
        affectedRecordId: user.id,
      },
      manager,
    );
  });

  it('não revoga sessões ao reativar conta', async () => {
    const user = createUser({ isActive: false });

    managerRepository.findOne.mockResolvedValue(user);

    await service.setActive(
      user.id,
      true,
      '0190f000-0000-7000-8000-000000000099',
    );

    expect(sessionsService.revokeAllForUser).not.toHaveBeenCalled();
    expect(auditService.record).not.toHaveBeenCalled();
  });

  it('rejeita ativação de conta inexistente', async () => {
    managerRepository.findOne.mockResolvedValue(null);

    await expect(
      service.setActive(
        '0190f000-0000-7000-8000-000000000404',
        false,
        '0190f000-0000-7000-8000-000000000099',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('redefine a senha com hash e exige troca no próximo acesso', async () => {
    const user = createUser({ mustChangePassword: false });

    repository.findOne.mockResolvedValue(user);

    await service.resetPassword(user.id, 'TempSenha123');

    expect(await bcrypt.compare('TempSenha123', user.passwordHash)).toBe(true);
    expect(user.mustChangePassword).toBe(true);
    expect(repository.save).toHaveBeenCalledWith(user);
  });

  it('altera a própria senha somente com a senha atual correta', async () => {
    const user = createUser({ mustChangePassword: true });
    repository.findOne.mockResolvedValue(user);

    await expect(
      service.changePassword(user.id, {
        currentPassword: 'senhaErrada',
        newPassword: 'NovaSenha123',
      }),
    ).rejects.toThrow('Senha atual inválida.');

    await service.changePassword(user.id, {
      currentPassword: 'senhaAtual123',
      newPassword: 'NovaSenha123',
    });

    expect(await bcrypt.compare('NovaSenha123', user.passwordHash)).toBe(true);
    expect(user.mustChangePassword).toBe(false);
  });
});
