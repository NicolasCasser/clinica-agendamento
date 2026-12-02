import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { OPERATIONAL_TIME_ZONE } from '../../common/constants/time.constants';

type QueryExecutor = Pick<DataSource | EntityManager, 'query'>;

interface CountRow {
  count: number;
}

interface ExistsRow {
  exists: boolean;
}

interface SlotAvailabilityRow {
  offsetMinutes: string | null;
  hasBlock: boolean;
}

@Injectable()
export class AppointmentConflictsService {
  constructor(private readonly dataSource: DataSource) {}

  async countFutureScheduledByProfessional(
    professionalId: string,
    manager?: EntityManager,
  ): Promise<number> {
    const rows = await this.executor(manager).query<CountRow[]>(
      `SELECT COUNT(*)::int AS "count"
       FROM appointments
       WHERE professional_id = $1
         AND status = 'scheduled'
         AND start_at > now()`,
      [professionalId],
    );

    return rows[0]?.count ?? 0;
  }

  async countFutureScheduledByPatient(
    patientId: string,
    manager?: EntityManager,
  ): Promise<number> {
    const rows = await this.executor(manager).query<CountRow[]>(
      `SELECT COUNT(*)::int AS "count"
       FROM appointments
       WHERE patient_id = $1
         AND status = 'scheduled'
         AND start_at > now()`,
      [patientId],
    );

    return rows[0]?.count ?? 0;
  }

  async hasAppointmentBetween(
    professionalId: string,
    patientId: string,
    manager?: EntityManager,
  ): Promise<boolean> {
    const rows = await this.executor(manager).query<ExistsRow[]>(
      `SELECT EXISTS (
         SELECT 1
         FROM appointments
         WHERE professional_id = $1
           AND patient_id = $2
       ) AS "exists"`,
      [professionalId, patientId],
    );

    return rows[0]?.exists ?? false;
  }

  async assertSlotAvailable(
    professionalId: string,
    startAt: Date,
    endAt: Date,
    durationMinutes: number,
    manager: EntityManager,
  ): Promise<void> {
    const rows = await manager.query<SlotAvailabilityRow[]>(
      `SELECT
         (
           SELECT EXTRACT(EPOCH FROM (($2 AT TIME ZONE $4)::time - ra.start_time)) / 60
           FROM recurring_availabilities ra
           WHERE ra.professional_id = $1
             AND (($2 AT TIME ZONE $4)::date = ($3 AT TIME ZONE $4)::date)
             AND ra.weekday = (
               CASE EXTRACT(ISODOW FROM $2 AT TIME ZONE $4)
                 WHEN 1 THEN 'monday'
                 WHEN 2 THEN 'tuesday'
                 WHEN 3 THEN 'wednesday'
                 WHEN 4 THEN 'thursday'
                 WHEN 5 THEN 'friday'
                 WHEN 6 THEN 'saturday'
                 WHEN 7 THEN 'sunday'
               END
             )::"WeekDay"
             AND ra.start_time <= ($2 AT TIME ZONE $4)::time
             AND ra.end_time >= ($3 AT TIME ZONE $4)::time
           ORDER BY ra.start_time
           LIMIT 1
         ) AS "offsetMinutes",
         EXISTS (
           SELECT 1
           FROM availability_blocks b
           WHERE b.professional_id = $1
             AND b.start_at < $3
             AND b.end_at > $2
         ) AS "hasBlock"`,
      [professionalId, startAt, endAt, OPERATIONAL_TIME_ZONE],
    );

    const slot = rows[0];
    const offsetMinutes = slot?.offsetMinutes;

    if (offsetMinutes === null || offsetMinutes === undefined) {
      throw new ConflictException(
        'O horário informado está fora da disponibilidade do profissional.',
      );
    }

    if (Number(offsetMinutes) % durationMinutes !== 0) {
      throw new BadRequestException(
        `O horário de início deve seguir intervalos de ${durationMinutes} minutos a partir do início da disponibilidade do profissional.`,
      );
    }

    if (slot.hasBlock) {
      throw new ConflictException(
        'O horário informado está bloqueado para o profissional.',
      );
    }
  }

  async assertNoScheduledOverlap(
    professionalId: string,
    startAt: Date,
    endAt: Date,
    manager: EntityManager,
  ): Promise<void> {
    const rows = await manager.query<ExistsRow[]>(
      `SELECT EXISTS (
         SELECT 1
         FROM appointments
         WHERE professional_id = $1
           AND status = 'scheduled'
           AND start_at < $3
           AND end_at > $2
       ) AS "exists"`,
      [professionalId, startAt, endAt],
    );

    if (rows[0]?.exists) {
      throw new ConflictException(
        'Já existe um agendamento ativo para este profissional no período informado.',
      );
    }
  }

  /**
   * Rejeita a alteração se algum agendamento ainda não encerrado deixar de
   * caber integralmente na disponibilidade recorrente ou passar a coincidir
   * com um bloqueio.
   */
  async assertAvailabilityPreservesScheduledAppointments(
    professionalId: string,
    manager: EntityManager,
  ): Promise<void> {
    const rows = await manager.query<CountRow[]>(
      `SELECT COUNT(*)::int AS "count"
       FROM appointments a
       WHERE a.professional_id = $1
         AND a.status = 'scheduled'
         AND a.end_at > now()
         AND (
           (a.start_at AT TIME ZONE $2)::date
             <> (a.end_at AT TIME ZONE $2)::date
           OR NOT EXISTS (
             SELECT 1
             FROM recurring_availabilities ra
             WHERE ra.professional_id = a.professional_id
               AND ra.weekday = (
                 CASE EXTRACT(ISODOW FROM a.start_at AT TIME ZONE $2)
                   WHEN 1 THEN 'monday'
                   WHEN 2 THEN 'tuesday'
                   WHEN 3 THEN 'wednesday'
                   WHEN 4 THEN 'thursday'
                   WHEN 5 THEN 'friday'
                   WHEN 6 THEN 'saturday'
                   WHEN 7 THEN 'sunday'
                 END
               )::"WeekDay"
               AND ra.start_time <= (a.start_at AT TIME ZONE $2)::time
               AND ra.end_time >= (a.end_at AT TIME ZONE $2)::time
           )
           OR EXISTS (
             SELECT 1
             FROM availability_blocks b
             WHERE b.professional_id = a.professional_id
               AND b.start_at < a.end_at
               AND b.end_at > a.start_at
           )
         )`,
      [professionalId, OPERATIONAL_TIME_ZONE],
    );

    const conflicts = rows[0]?.count ?? 0;

    if (conflicts > 0) {
      throw new ConflictException(
        `A alteração deixaria ${conflicts} agendamento(s) agendado(s) fora da disponibilidade ou em período bloqueado.`,
      );
    }
  }

  private executor(manager?: EntityManager): QueryExecutor {
    return manager ?? this.dataSource;
  }
}
