import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { UserRole } from '../../common/enums/user-role.enum';
import { assertVersionMatches } from '../../common/utils/optimistic-lock';
import { buildPaginationMeta } from '../../common/utils/pagination';
import {
  acquireResourceLock,
  professionalLockKey,
} from '../../common/utils/resource-lock';
import { AppointmentConflictsService } from '../appointments/appointment-conflicts.service';
import { User } from '../users/entities/user.entity';
import { CreateProfessionalDto } from './dto/create-professional.dto';
import { ListProfessionalsQueryDto } from './dto/list-professionals-query.dto';
import { SetProfessionalActiveDto } from './dto/set-professional-active.dto';
import { UpdateProfessionalDto } from './dto/update-professional.dto';
import { Professional } from './entities/professional.entity';

export interface ProfessionalListResult {
  data: Professional[];
  meta: ReturnType<typeof buildPaginationMeta>;
}

@Injectable()
export class ProfessionalsService {
  constructor(
    @InjectRepository(Professional)
    private readonly repository: Repository<Professional>,
    private readonly dataSource: DataSource,
    private readonly appointmentConflicts: AppointmentConflictsService,
  ) {}

  async create(input: CreateProfessionalDto): Promise<Professional> {
    return this.dataSource.transaction(async (manager) => {
      if (input.userId) {
        const user = await manager.getRepository(User).findOne({
          where: { id: input.userId },
          lock: { mode: 'pessimistic_write' },
        });

        if (!user) {
          throw new BadRequestException(
            'A conta de usuário informada não existe.',
          );
        }

        if (user.role !== UserRole.Professional) {
          throw new BadRequestException(
            'Somente contas com papel profissional podem ser vinculadas.',
          );
        }

        const existingLink = await manager.getRepository(Professional).findOne({
          where: { userId: input.userId },
          select: { id: true },
        });

        if (existingLink) {
          throw new ConflictException(
            'Esta conta já está vinculada a outro registro profissional.',
          );
        }
      }

      const professional = manager.getRepository(Professional).create({
        name: input.name,
        defaultAppointmentDurationMinutes:
          input.defaultAppointmentDurationMinutes,
        userId: input.userId ?? null,
        isActive: true,
      });

      return manager.getRepository(Professional).save(professional);
    });
  }

  async findAll(
    query: ListProfessionalsQueryDto,
  ): Promise<ProfessionalListResult> {
    const queryBuilder = this.repository.createQueryBuilder('professional');

    if (query.search) {
      queryBuilder.andWhere('professional.name ILIKE :search', {
        search: `%${query.search}%`,
      });
    }

    if (query.isActive !== undefined) {
      queryBuilder.andWhere('professional.isActive = :isActive', {
        isActive: query.isActive,
      });
    }

    queryBuilder
      .orderBy('professional.name', 'ASC')
      .addOrderBy('professional.id', 'ASC')
      .skip((query.page - 1) * 20)
      .take(20);

    const [data, total] = await queryBuilder.getManyAndCount();

    return {
      data,
      meta: buildPaginationMeta(total, query.page),
    };
  }

  findById(id: string): Promise<Professional | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByIdOrFail(id: string): Promise<Professional> {
    const professional = await this.findById(id);

    if (!professional) {
      throw new NotFoundException('Profissional não encontrado.');
    }

    return professional;
  }

  findByUserId(userId: string): Promise<Professional | null> {
    return this.repository.findOne({ where: { userId } });
  }

  async update(
    id: string,
    input: UpdateProfessionalDto,
  ): Promise<Professional> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Professional);
      const professional = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!professional) {
        throw new NotFoundException('Profissional não encontrado.');
      }

      assertVersionMatches(professional.version, input.version);

      if (input.name !== undefined) {
        professional.name = input.name;
      }

      if (input.defaultAppointmentDurationMinutes !== undefined) {
        professional.defaultAppointmentDurationMinutes =
          input.defaultAppointmentDurationMinutes;
      }

      await repository.save(professional);

      return repository.findOneOrFail({ where: { id } });
    });
  }

  async setActive(
    id: string,
    input: SetProfessionalActiveDto,
  ): Promise<Professional> {
    return this.dataSource.transaction(async (manager) => {
      await acquireResourceLock(manager, professionalLockKey(id));

      const repository = manager.getRepository(Professional);
      const professional = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!professional) {
        throw new NotFoundException('Profissional não encontrado.');
      }

      assertVersionMatches(professional.version, input.version);

      if (professional.isActive === input.isActive) {
        return professional;
      }

      if (!input.isActive) {
        const pending =
          await this.appointmentConflicts.countFutureScheduledByProfessional(
            professional.id,
            manager,
          );

        if (pending > 0) {
          throw new ConflictException(
            `Existem ${pending} agendamento(s) futuro(s) agendado(s) para este profissional. Cancele ou reorganize-os antes de desativar.`,
          );
        }
      }

      professional.isActive = input.isActive;

      await repository.save(professional);

      return repository.findOneOrFail({ where: { id } });
    });
  }
}
