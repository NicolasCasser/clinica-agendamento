import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { OPERATIONAL_TIME_ZONE } from '../../common/constants/time.constants';
import { AppointmentStatus } from '../../common/enums/appointment-status.enum';
import { AuditAction } from '../../common/enums/audit-action.enum';
import { AuditEntity } from '../../common/enums/audit-entity.enum';
import { UserRole } from '../../common/enums/user-role.enum';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import {
  buildPaginationMeta,
  DEFAULT_PAGE_SIZE,
} from '../../common/utils/pagination';
import {
  acquireResourceLock,
  patientLockKey,
  professionalLockKey,
} from '../../common/utils/resource-lock';
import { AuditService } from '../audit/audit.service';
import { Patient } from '../patients/entities/patient.entity';
import { Professional } from '../professionals/entities/professional.entity';
import { AppointmentConflictsService } from './appointment-conflicts.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { ListAppointmentsQueryDto } from './dto/list-appointments-query.dto';
import { Appointment } from './entities/appointment.entity';

export interface AppointmentListResult {
  data: Appointment[];
  meta: ReturnType<typeof buildPaginationMeta>;
}

@Injectable()
export class AppointmentsService {
  constructor(
    @InjectRepository(Appointment)
    private readonly repository: Repository<Appointment>,
    @InjectRepository(Professional)
    private readonly professionalRepository: Repository<Professional>,
    private readonly dataSource: DataSource,
    private readonly appointmentConflicts: AppointmentConflictsService,
    private readonly auditService: AuditService,
  ) {}

  async create(
    input: CreateAppointmentDto,
    user: AuthenticatedUser,
  ): Promise<Appointment> {
    const startAt = new Date(input.startAt);

    if (Number.isNaN(startAt.getTime())) {
      throw new BadRequestException('Data/hora inválida.');
    }

    return this.dataSource.transaction(async (manager) => {
      await acquireResourceLock(
        manager,
        professionalLockKey(input.professionalId),
      );
      await acquireResourceLock(manager, patientLockKey(input.patientId));

      const professional = await manager.getRepository(Professional).findOne({
        where: { id: input.professionalId },
        lock: { mode: 'pessimistic_read' },
      });

      if (!professional) {
        throw new NotFoundException('Profissional não encontrado.');
      }

      const patient = await manager.getRepository(Patient).findOne({
        where: { id: input.patientId },
        lock: { mode: 'pessimistic_read' },
      });

      if (!patient) {
        throw new NotFoundException('Paciente não encontrado.');
      }

      if (!professional.isActive) {
        throw new BadRequestException(
          'Não é possível agendar com um profissional desativado.',
        );
      }

      if (!patient.isActive) {
        throw new BadRequestException(
          'Não é possível agendar para um paciente inativo.',
        );
      }

      if (startAt.getTime() <= Date.now()) {
        throw new BadRequestException(
          'O início do agendamento não pode estar no passado.',
        );
      }

      const endAt = new Date(
        startAt.getTime() +
          professional.defaultAppointmentDurationMinutes * 60_000,
      );

      await this.appointmentConflicts.assertSlotAvailable(
        professional.id,
        startAt,
        endAt,
        professional.defaultAppointmentDurationMinutes,
        manager,
      );
      await this.appointmentConflicts.assertNoScheduledOverlap(
        professional.id,
        startAt,
        endAt,
        manager,
      );

      const repository = manager.getRepository(Appointment);
      const appointment = repository.create({
        patientId: patient.id,
        professionalId: professional.id,
        startAt,
        endAt,
        status: AppointmentStatus.Scheduled,
        cancelledAt: null,
        cancelledByUserId: null,
        completedAt: null,
        completedByUserId: null,
      });

      await repository.save(appointment);
      await this.recordAudit(
        user,
        AuditAction.AppointmentCreated,
        appointment.id,
        manager,
      );

      return repository.findOneOrFail({
        where: { id: appointment.id },
        relations: { patient: true, professional: true },
      });
    });
  }

  async findAll(
    query: ListAppointmentsQueryDto,
    user: AuthenticatedUser,
  ): Promise<AppointmentListResult> {
    const queryBuilder = this.repository
      .createQueryBuilder('appointment')
      .leftJoinAndSelect('appointment.patient', 'patient')
      .leftJoinAndSelect('appointment.professional', 'professional');

    if (user.role === UserRole.Professional) {
      const ownProfessional = await this.professionalRepository.findOne({
        where: { userId: user.id },
        select: { id: true },
      });

      if (!ownProfessional) {
        throw new ForbiddenException(
          'Você não possui um registro profissional vinculado.',
        );
      }

      if (query.professionalId && query.professionalId !== ownProfessional.id) {
        throw new ForbiddenException(
          'Você só pode consultar a própria agenda.',
        );
      }

      queryBuilder.andWhere('appointment.professionalId = :professionalId', {
        professionalId: ownProfessional.id,
      });
    } else if (query.professionalId) {
      queryBuilder.andWhere('appointment.professionalId = :professionalId', {
        professionalId: query.professionalId,
      });
    }

    if (query.patientId) {
      queryBuilder.andWhere('appointment.patientId = :patientId', {
        patientId: query.patientId,
      });
    }

    if (query.status) {
      queryBuilder.andWhere('appointment.status = :status', {
        status: query.status,
      });
    }

    if (query.date) {
      queryBuilder.andWhere(
        'CAST(appointment.startAt AT TIME ZONE :timeZone AS date) = :date',
        { timeZone: OPERATIONAL_TIME_ZONE, date: query.date },
      );
    }

    if (query.search) {
      queryBuilder.andWhere(
        '(patient.fullName ILIKE :search OR professional.name ILIKE :search)',
        { search: `%${query.search}%` },
      );
    }

    queryBuilder
      .orderBy('appointment.startAt', 'ASC')
      .addOrderBy('appointment.id', 'ASC')
      .skip((query.page - 1) * DEFAULT_PAGE_SIZE)
      .take(DEFAULT_PAGE_SIZE);

    const [data, total] = await queryBuilder.getManyAndCount();

    return {
      data,
      meta: buildPaginationMeta(total, query.page),
    };
  }

  async findByIdForUser(
    id: string,
    user: AuthenticatedUser,
  ): Promise<Appointment> {
    const appointment = await this.repository.findOne({
      where: { id },
      relations: { patient: true, professional: true },
    });

    if (!appointment) {
      throw new NotFoundException('Agendamento não encontrado.');
    }

    if (user.role === UserRole.Professional) {
      const ownProfessional = await this.professionalRepository.findOne({
        where: { userId: user.id },
        select: { id: true },
      });

      if (
        !ownProfessional ||
        ownProfessional.id !== appointment.professionalId
      ) {
        throw new ForbiddenException(
          'Você só pode consultar a própria agenda.',
        );
      }
    }

    return appointment;
  }

  async cancel(id: string, user: AuthenticatedUser): Promise<Appointment> {
    if (
      user.role !== UserRole.Administrator &&
      user.role !== UserRole.Receptionist
    ) {
      throw new ForbiddenException(
        'Somente administradores e recepcionistas podem cancelar agendamentos.',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Appointment);
      const appointment = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!appointment) {
        throw new NotFoundException('Agendamento não encontrado.');
      }

      if (appointment.status !== AppointmentStatus.Scheduled) {
        throw new ConflictException(
          'Somente agendamentos agendados podem ser cancelados.',
        );
      }

      appointment.status = AppointmentStatus.Cancelled;
      appointment.cancelledAt = new Date();
      appointment.cancelledByUserId = user.id;
      appointment.completedAt = null;
      appointment.completedByUserId = null;

      await repository.save(appointment);
      await this.recordAudit(
        user,
        AuditAction.AppointmentCancelled,
        appointment.id,
        manager,
      );

      return repository.findOneOrFail({
        where: { id: appointment.id },
        relations: { patient: true, professional: true },
      });
    });
  }

  async complete(id: string, user: AuthenticatedUser): Promise<Appointment> {
    if (
      user.role !== UserRole.Administrator &&
      user.role !== UserRole.Professional
    ) {
      throw new ForbiddenException(
        'Somente administradores e o profissional responsável podem concluir agendamentos.',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Appointment);
      const appointment = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!appointment) {
        throw new NotFoundException('Agendamento não encontrado.');
      }

      if (user.role === UserRole.Professional) {
        const ownProfessional = await manager
          .getRepository(Professional)
          .findOne({
            where: { userId: user.id },
            select: { id: true },
          });

        if (
          !ownProfessional ||
          ownProfessional.id !== appointment.professionalId
        ) {
          throw new ForbiddenException(
            'Você só pode concluir os próprios agendamentos.',
          );
        }
      }

      if (appointment.status !== AppointmentStatus.Scheduled) {
        throw new ConflictException(
          'Somente agendamentos agendados podem ser concluídos.',
        );
      }

      appointment.status = AppointmentStatus.Completed;
      appointment.completedAt = new Date();
      appointment.completedByUserId = user.id;
      appointment.cancelledAt = null;
      appointment.cancelledByUserId = null;

      await repository.save(appointment);
      await this.recordAudit(
        user,
        AuditAction.AppointmentCompleted,
        appointment.id,
        manager,
      );

      return repository.findOneOrFail({
        where: { id: appointment.id },
        relations: { patient: true, professional: true },
      });
    });
  }

  private recordAudit(
    user: AuthenticatedUser,
    action: AuditAction,
    appointmentId: string,
    manager: EntityManager,
  ): Promise<unknown> {
    return this.auditService.record(
      {
        userId: user.id,
        action,
        affectedEntity: AuditEntity.Appointment,
        affectedRecordId: appointmentId,
      },
      manager,
    );
  }
}
