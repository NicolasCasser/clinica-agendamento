import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { UserRole } from '../../common/enums/user-role.enum';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { assertVersionMatches } from '../../common/utils/optimistic-lock';
import {
  buildPaginationMeta,
  DEFAULT_PAGE_SIZE,
} from '../../common/utils/pagination';
import {
  acquireResourceLock,
  patientLockKey,
} from '../../common/utils/resource-lock';
import { AppointmentConflictsService } from '../appointments/appointment-conflicts.service';
import { ProfessionalsService } from '../professionals/professionals.service';
import { CreatePatientDto } from './dto/create-patient.dto';
import { ListPatientsQueryDto } from './dto/list-patients-query.dto';
import { SetPatientActiveDto } from './dto/set-patient-active.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';
import { Patient } from './entities/patient.entity';

export interface PatientListResult {
  data: Patient[];
  meta: ReturnType<typeof buildPaginationMeta>;
}

export interface PatientCreationResult {
  patient: Patient;
  duplicatePhoneWarning: boolean;
}

@Injectable()
export class PatientsService {
  constructor(
    @InjectRepository(Patient)
    private readonly repository: Repository<Patient>,
    private readonly dataSource: DataSource,
    private readonly professionalsService: ProfessionalsService,
    private readonly appointmentConflicts: AppointmentConflictsService,
  ) {}

  async create(input: CreatePatientDto): Promise<PatientCreationResult> {
    const duplicatePhoneWarning =
      (await this.repository.count({
        where: { phone: input.phone },
      })) > 0;

    const patient = await this.repository.save(
      this.repository.create({
        fullName: input.fullName,
        phone: input.phone,
        email: input.email ?? null,
        isActive: true,
      }),
    );

    return { patient, duplicatePhoneWarning };
  }

  async findAll(query: ListPatientsQueryDto): Promise<PatientListResult> {
    const queryBuilder = this.repository.createQueryBuilder('patient');

    if (query.search) {
      const digits = query.search.replace(/\D/g, '');

      if (digits.length > 0) {
        queryBuilder.andWhere(
          '(patient.fullName ILIKE :search OR patient.phone LIKE :digits)',
          {
            search: `%${query.search}%`,
            digits: `%${digits}%`,
          },
        );
      } else {
        queryBuilder.andWhere('patient.fullName ILIKE :search', {
          search: `%${query.search}%`,
        });
      }
    }

    if (query.phone) {
      queryBuilder.andWhere('patient.phone = :phone', {
        phone: query.phone,
      });
    }

    if (query.isActive !== undefined) {
      queryBuilder.andWhere('patient.isActive = :isActive', {
        isActive: query.isActive,
      });
    }

    queryBuilder
      .orderBy('patient.fullName', 'ASC')
      .addOrderBy('patient.id', 'ASC')
      .skip((query.page - 1) * DEFAULT_PAGE_SIZE)
      .take(DEFAULT_PAGE_SIZE);

    const [data, total] = await queryBuilder.getManyAndCount();

    return {
      data,
      meta: buildPaginationMeta(total, query.page),
    };
  }

  findById(id: string): Promise<Patient | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByIdOrFail(id: string): Promise<Patient> {
    const patient = await this.findById(id);

    if (!patient) {
      throw new NotFoundException('Paciente não encontrado.');
    }

    return patient;
  }

  async findByIdForUser(id: string, user: AuthenticatedUser): Promise<Patient> {
    const patient = await this.findByIdOrFail(id);

    if (user.role !== UserRole.Professional) {
      return patient;
    }

    const professional = await this.professionalsService.findByUserId(user.id);

    if (!professional) {
      throw new ForbiddenException(
        'Você não tem permissão para acessar este paciente.',
      );
    }

    const hasAppointment =
      await this.appointmentConflicts.hasAppointmentBetween(
        professional.id,
        patient.id,
      );

    if (!hasAppointment) {
      throw new ForbiddenException(
        'Você só pode consultar pacientes com agendamentos vinculados a você.',
      );
    }

    return patient;
  }

  async update(id: string, input: UpdatePatientDto): Promise<Patient> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Patient);
      const patient = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!patient) {
        throw new NotFoundException('Paciente não encontrado.');
      }

      assertVersionMatches(patient.version, input.version);

      if (input.fullName !== undefined) {
        patient.fullName = input.fullName;
      }

      if (input.phone !== undefined) {
        patient.phone = input.phone;
      }

      if (input.email !== undefined) {
        patient.email = input.email;
      }

      await repository.save(patient);

      return repository.findOneOrFail({ where: { id } });
    });
  }

  async setActive(id: string, input: SetPatientActiveDto): Promise<Patient> {
    return this.dataSource.transaction(async (manager) => {
      await acquireResourceLock(manager, patientLockKey(id));

      const repository = manager.getRepository(Patient);
      const patient = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!patient) {
        throw new NotFoundException('Paciente não encontrado.');
      }

      assertVersionMatches(patient.version, input.version);

      if (patient.isActive === input.isActive) {
        return patient;
      }

      if (!input.isActive) {
        const pending =
          await this.appointmentConflicts.countFutureScheduledByPatient(
            patient.id,
            manager,
          );

        if (pending > 0) {
          throw new ConflictException(
            `Existem ${pending} agendamento(s) futuro(s) agendado(s) para este paciente. Cancele ou reorganize-os antes de inativar.`,
          );
        }
      }

      patient.isActive = input.isActive;

      await repository.save(patient);

      return repository.findOneOrFail({ where: { id } });
    });
  }
}
