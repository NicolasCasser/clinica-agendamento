import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AuditAction } from '../../common/enums/audit-action.enum';
import { AuditEntity } from '../../common/enums/audit-entity.enum';
import { UserRole } from '../../common/enums/user-role.enum';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { assertVersionMatches } from '../../common/utils/optimistic-lock';
import {
  acquireResourceLock,
  professionalLockKey,
} from '../../common/utils/resource-lock';
import { AuditService } from '../audit/audit.service';
import { AppointmentConflictsService } from '../appointments/appointment-conflicts.service';
import { Professional } from '../professionals/entities/professional.entity';
import { ProfessionalsService } from '../professionals/professionals.service';
import { CreateAvailabilityBlockDto } from './dto/create-availability-block.dto';
import { CreateRecurringAvailabilityDto } from './dto/create-recurring-availability.dto';
import { UpdateAvailabilityBlockDto } from './dto/update-availability-block.dto';
import { UpdateRecurringAvailabilityDto } from './dto/update-recurring-availability.dto';
import { AvailabilityBlock } from './entities/availability-block.entity';
import { RecurringAvailability } from './entities/recurring-availability.entity';

type AccessMode = 'read' | 'write';

export interface AvailabilityResult {
  recurringAvailabilities: RecurringAvailability[];
  blocks: AvailabilityBlock[];
}

type RecurringRepository = Repository<RecurringAvailability>;
type BlockRepository = Repository<AvailabilityBlock>;

function toDatabaseTime(time: string): string {
  return `${time}:00`;
}

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);

  return hours * 60 + minutes;
}

function parseDateTime(value: string): Date {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException('Data/hora inválida.');
  }

  return date;
}

function assertPeriod(startTime: string, endTime: string): void {
  if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
    throw new BadRequestException(
      'O horário final deve ser posterior ao horário inicial.',
    );
  }
}

function assertDateTimePeriod(startAt: Date, endAt: Date): void {
  if (endAt.getTime() <= startAt.getTime()) {
    throw new BadRequestException(
      'O horário final deve ser posterior ao horário inicial.',
    );
  }
}

@Injectable()
export class AvailabilityService {
  constructor(
    @InjectRepository(RecurringAvailability)
    private readonly recurringRepository: RecurringRepository,
    @InjectRepository(AvailabilityBlock)
    private readonly blockRepository: BlockRepository,
    private readonly dataSource: DataSource,
    private readonly professionalsService: ProfessionalsService,
    private readonly appointmentConflicts: AppointmentConflictsService,
    private readonly auditService: AuditService,
  ) {}

  async getAvailability(
    professionalId: string,
    user: AuthenticatedUser,
  ): Promise<AvailabilityResult> {
    await this.authorize(professionalId, user, 'read');

    const [recurringAvailabilities, blocks] = await Promise.all([
      this.recurringRepository.find({
        where: { professionalId },
        order: { weekday: 'ASC', startTime: 'ASC' },
      }),
      this.blockRepository.find({
        where: { professionalId },
        order: { startAt: 'ASC' },
      }),
    ]);

    return { recurringAvailabilities, blocks };
  }

  async createRecurring(
    professionalId: string,
    input: CreateRecurringAvailabilityDto,
    user: AuthenticatedUser,
  ): Promise<RecurringAvailability> {
    await this.authorize(professionalId, user, 'write');
    assertPeriod(input.startTime, input.endTime);

    return this.dataSource.transaction(async (manager) => {
      await acquireResourceLock(manager, professionalLockKey(professionalId));

      const repository = manager.getRepository(RecurringAvailability);

      await this.assertNoRecurringOverlap(
        repository,
        professionalId,
        input.weekday,
        input.startTime,
        input.endTime,
      );

      const availability = repository.create({
        professionalId,
        weekday: input.weekday,
        startTime: toDatabaseTime(input.startTime),
        endTime: toDatabaseTime(input.endTime),
      });

      await repository.save(availability);
      await this.assertAppointmentsRemainValid(professionalId, manager);
      await this.recordAudit(
        user,
        AuditEntity.RecurringAvailability,
        availability.id,
        manager,
      );

      return availability;
    });
  }

  async updateRecurring(
    professionalId: string,
    id: string,
    input: UpdateRecurringAvailabilityDto,
    user: AuthenticatedUser,
  ): Promise<RecurringAvailability> {
    await this.authorize(professionalId, user, 'write');

    return this.dataSource.transaction(async (manager) => {
      await acquireResourceLock(manager, professionalLockKey(professionalId));

      const repository = manager.getRepository(RecurringAvailability);
      const availability = await repository.findOne({
        where: { id, professionalId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!availability) {
        throw new NotFoundException('Disponibilidade não encontrada.');
      }

      assertVersionMatches(availability.version, input.version);

      const weekday = input.weekday ?? availability.weekday;
      const startTime = input.startTime ?? availability.startTime.slice(0, 5);
      const endTime = input.endTime ?? availability.endTime.slice(0, 5);

      assertPeriod(startTime, endTime);

      await this.assertNoRecurringOverlap(
        repository,
        professionalId,
        weekday,
        startTime,
        endTime,
        availability.id,
      );

      availability.weekday = weekday;
      availability.startTime = toDatabaseTime(startTime);
      availability.endTime = toDatabaseTime(endTime);

      await repository.save(availability);
      await this.assertAppointmentsRemainValid(professionalId, manager);
      await this.recordAudit(
        user,
        AuditEntity.RecurringAvailability,
        availability.id,
        manager,
      );

      return repository.findOneOrFail({ where: { id: availability.id } });
    });
  }

  async deleteRecurring(
    professionalId: string,
    id: string,
    version: number,
    user: AuthenticatedUser,
  ): Promise<void> {
    await this.authorize(professionalId, user, 'write');

    await this.dataSource.transaction(async (manager) => {
      await acquireResourceLock(manager, professionalLockKey(professionalId));

      const repository = manager.getRepository(RecurringAvailability);
      const availability = await repository.findOne({
        where: { id, professionalId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!availability) {
        throw new NotFoundException('Disponibilidade não encontrada.');
      }

      assertVersionMatches(availability.version, version);

      const availabilityId = availability.id;

      await repository.remove(availability);
      await this.assertAppointmentsRemainValid(professionalId, manager);
      await this.recordAudit(
        user,
        AuditEntity.RecurringAvailability,
        availabilityId,
        manager,
      );
    });
  }

  async createBlock(
    professionalId: string,
    input: CreateAvailabilityBlockDto,
    user: AuthenticatedUser,
  ): Promise<AvailabilityBlock> {
    await this.authorize(professionalId, user, 'write');

    const startAt = parseDateTime(input.startAt);
    const endAt = parseDateTime(input.endAt);

    assertDateTimePeriod(startAt, endAt);

    return this.dataSource.transaction(async (manager) => {
      await acquireResourceLock(manager, professionalLockKey(professionalId));

      const repository = manager.getRepository(AvailabilityBlock);

      await this.assertNoBlockOverlap(
        repository,
        professionalId,
        startAt,
        endAt,
      );

      const block = repository.create({
        professionalId,
        startAt,
        endAt,
      });

      await repository.save(block);
      await this.assertAppointmentsRemainValid(professionalId, manager);
      await this.recordAudit(
        user,
        AuditEntity.AvailabilityBlock,
        block.id,
        manager,
      );

      return block;
    });
  }

  async updateBlock(
    professionalId: string,
    id: string,
    input: UpdateAvailabilityBlockDto,
    user: AuthenticatedUser,
  ): Promise<AvailabilityBlock> {
    await this.authorize(professionalId, user, 'write');

    return this.dataSource.transaction(async (manager) => {
      await acquireResourceLock(manager, professionalLockKey(professionalId));

      const repository = manager.getRepository(AvailabilityBlock);
      const block = await repository.findOne({
        where: { id, professionalId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!block) {
        throw new NotFoundException('Bloqueio não encontrado.');
      }

      assertVersionMatches(block.version, input.version);

      const startAt = input.startAt
        ? parseDateTime(input.startAt)
        : block.startAt;
      const endAt = input.endAt ? parseDateTime(input.endAt) : block.endAt;

      assertDateTimePeriod(startAt, endAt);

      await this.assertNoBlockOverlap(
        repository,
        professionalId,
        startAt,
        endAt,
        block.id,
      );

      block.startAt = startAt;
      block.endAt = endAt;

      await repository.save(block);
      await this.assertAppointmentsRemainValid(professionalId, manager);
      await this.recordAudit(
        user,
        AuditEntity.AvailabilityBlock,
        block.id,
        manager,
      );

      return repository.findOneOrFail({ where: { id: block.id } });
    });
  }

  async deleteBlock(
    professionalId: string,
    id: string,
    version: number,
    user: AuthenticatedUser,
  ): Promise<void> {
    await this.authorize(professionalId, user, 'write');

    await this.dataSource.transaction(async (manager) => {
      await acquireResourceLock(manager, professionalLockKey(professionalId));

      const repository = manager.getRepository(AvailabilityBlock);
      const block = await repository.findOne({
        where: { id, professionalId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!block) {
        throw new NotFoundException('Bloqueio não encontrado.');
      }

      assertVersionMatches(block.version, version);

      const blockId = block.id;

      await repository.remove(block);
      await this.recordAudit(
        user,
        AuditEntity.AvailabilityBlock,
        blockId,
        manager,
      );
    });
  }

  private async authorize(
    professionalId: string,
    user: AuthenticatedUser,
    mode: AccessMode,
  ): Promise<Professional> {
    if (user.role === UserRole.Professional) {
      const ownProfessional = await this.professionalsService.findByUserId(
        user.id,
      );

      if (!ownProfessional || ownProfessional.id !== professionalId) {
        throw new ForbiddenException(
          'Você só pode gerenciar a própria disponibilidade.',
        );
      }

      return ownProfessional;
    }

    if (user.role === UserRole.Receptionist && mode === 'write') {
      throw new ForbiddenException(
        'Recepcionistas não podem alterar disponibilidades.',
      );
    }

    if (
      user.role === UserRole.Administrator ||
      user.role === UserRole.Receptionist
    ) {
      return this.professionalsService.findByIdOrFail(professionalId);
    }

    throw new ForbiddenException(
      'Você não tem permissão para acessar este recurso.',
    );
  }

  private async assertNoRecurringOverlap(
    repository: RecurringRepository,
    professionalId: string,
    weekday: string,
    startTime: string,
    endTime: string,
    excludeId?: string,
  ): Promise<void> {
    const queryBuilder = repository
      .createQueryBuilder('availability')
      .where('availability.professionalId = :professionalId', {
        professionalId,
      })
      .andWhere('availability.weekday = :weekday', { weekday })
      .andWhere(
        'availability.startTime < :endTime AND availability.endTime > :startTime',
        {
          startTime: toDatabaseTime(startTime),
          endTime: toDatabaseTime(endTime),
        },
      );

    if (excludeId) {
      queryBuilder.andWhere('availability.id <> :excludeId', { excludeId });
    }

    if ((await queryBuilder.getCount()) > 0) {
      throw new ConflictException(
        'Já existe um período de disponibilidade sobreposto para este profissional e dia da semana.',
      );
    }
  }

  private async assertNoBlockOverlap(
    repository: BlockRepository,
    professionalId: string,
    startAt: Date,
    endAt: Date,
    excludeId?: string,
  ): Promise<void> {
    const queryBuilder = repository
      .createQueryBuilder('block')
      .where('block.professionalId = :professionalId', { professionalId })
      .andWhere('block.startAt < :endAt AND block.endAt > :startAt', {
        startAt,
        endAt,
      });

    if (excludeId) {
      queryBuilder.andWhere('block.id <> :excludeId', { excludeId });
    }

    if ((await queryBuilder.getCount()) > 0) {
      throw new ConflictException(
        'Já existe um bloqueio sobreposto para este profissional.',
      );
    }
  }

  private async assertAppointmentsRemainValid(
    professionalId: string,
    manager: EntityManager,
  ): Promise<void> {
    await this.appointmentConflicts.assertAvailabilityPreservesScheduledAppointments(
      professionalId,
      manager,
    );
  }

  private async recordAudit(
    user: AuthenticatedUser,
    affectedEntity: AuditEntity,
    affectedRecordId: string,
    manager: EntityManager,
  ): Promise<void> {
    await this.auditService.record(
      {
        userId: user.id,
        action: AuditAction.AvailabilityChanged,
        affectedEntity,
        affectedRecordId,
      },
      manager,
    );
  }
}
