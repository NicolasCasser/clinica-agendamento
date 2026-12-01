import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateInitialSchema1796166055162 implements MigrationInterface {
  name = 'CreateInitialSchema1796166055162';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE EXTENSION IF NOT EXISTS btree_gist;

      CREATE TYPE "UserRole" AS ENUM (
        'administrator',
        'receptionist',
        'professional'
      );

      CREATE TYPE "AppointmentStatus" AS ENUM (
        'scheduled',
        'cancelled',
        'completed'
      );

      CREATE TYPE "WeekDay" AS ENUM (
        'monday',
        'tuesday',
        'wednesday',
        'thursday',
        'friday',
        'saturday',
        'sunday'
      );

      CREATE TYPE "AuditAction" AS ENUM (
        'appointment_created',
        'appointment_cancelled',
        'appointment_completed',
        'account_deactivated',
        'availability_changed'
      );

      CREATE TYPE "AuditEntity" AS ENUM (
        'appointment',
        'user',
        'recurring_availability',
        'availability_block'
      );

      CREATE TABLE users (
        id uuid PRIMARY KEY,
        name varchar(150) NOT NULL,
        email varchar(254) NOT NULL,
        password_hash varchar NOT NULL,
        role "UserRole" NOT NULL,
        is_active boolean NOT NULL DEFAULT true,
        must_change_password boolean NOT NULL DEFAULT false,
        failed_login_attempts integer NOT NULL DEFAULT 0,
        locked_until timestamptz NULL,
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT uq_users_email UNIQUE (email),
        CONSTRAINT ck_users_failed_login_attempts CHECK (
          failed_login_attempts >= 0
        ),
        CONSTRAINT ck_users_version CHECK (version >= 1)
      );

      CREATE TABLE patients (
        id uuid PRIMARY KEY,
        full_name varchar(150) NOT NULL,
        phone varchar(11) NOT NULL,
        email varchar(254) NULL,
        is_active boolean NOT NULL DEFAULT true,
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT ck_patients_version CHECK (version >= 1)
      );

      CREATE TABLE professionals (
        id uuid PRIMARY KEY,
        user_id uuid NULL,
        name varchar(150) NOT NULL,
        default_appointment_duration_minutes integer NOT NULL,
        is_active boolean NOT NULL DEFAULT true,
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT uq_professionals_user_id UNIQUE (user_id),
        CONSTRAINT fk_professionals_user_id FOREIGN KEY (user_id)
          REFERENCES users (id) ON DELETE RESTRICT,
        CONSTRAINT ck_professionals_duration CHECK (
          default_appointment_duration_minutes BETWEEN 5 AND 240
        ),
        CONSTRAINT ck_professionals_version CHECK (version >= 1)
      );

      CREATE TABLE recurring_availabilities (
        id uuid PRIMARY KEY,
        professional_id uuid NOT NULL,
        weekday "WeekDay" NOT NULL,
        start_time time(0) NOT NULL,
        end_time time(0) NOT NULL,
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT fk_recurring_availabilities_professional_id
          FOREIGN KEY (professional_id)
          REFERENCES professionals (id) ON DELETE RESTRICT,
        CONSTRAINT ck_recurring_availabilities_period CHECK (
          end_time > start_time
        ),
        CONSTRAINT ck_recurring_availabilities_version CHECK (version >= 1)
      );

      CREATE TABLE availability_blocks (
        id uuid PRIMARY KEY,
        professional_id uuid NOT NULL,
        start_at timestamptz NOT NULL,
        end_at timestamptz NOT NULL,
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT fk_availability_blocks_professional_id
          FOREIGN KEY (professional_id)
          REFERENCES professionals (id) ON DELETE RESTRICT,
        CONSTRAINT ck_availability_blocks_period CHECK (end_at > start_at),
        CONSTRAINT ck_availability_blocks_version CHECK (version >= 1)
      );

      CREATE TABLE appointments (
        id uuid PRIMARY KEY,
        patient_id uuid NOT NULL,
        professional_id uuid NOT NULL,
        start_at timestamptz NOT NULL,
        end_at timestamptz NOT NULL,
        status "AppointmentStatus" NOT NULL,
        cancelled_at timestamptz NULL,
        cancelled_by_user_id uuid NULL,
        completed_at timestamptz NULL,
        completed_by_user_id uuid NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT fk_appointments_patient_id FOREIGN KEY (patient_id)
          REFERENCES patients (id) ON DELETE RESTRICT,
        CONSTRAINT fk_appointments_professional_id FOREIGN KEY (professional_id)
          REFERENCES professionals (id) ON DELETE RESTRICT,
        CONSTRAINT fk_appointments_cancelled_by_user_id
          FOREIGN KEY (cancelled_by_user_id)
          REFERENCES users (id) ON DELETE RESTRICT,
        CONSTRAINT fk_appointments_completed_by_user_id
          FOREIGN KEY (completed_by_user_id)
          REFERENCES users (id) ON DELETE RESTRICT,
        CONSTRAINT ck_appointments_period CHECK (end_at > start_at),
        CONSTRAINT ck_appointments_status_fields CHECK (
          (
            status = 'scheduled'
            AND cancelled_at IS NULL
            AND cancelled_by_user_id IS NULL
            AND completed_at IS NULL
            AND completed_by_user_id IS NULL
          )
          OR (
            status = 'cancelled'
            AND cancelled_at IS NOT NULL
            AND cancelled_by_user_id IS NOT NULL
            AND completed_at IS NULL
            AND completed_by_user_id IS NULL
          )
          OR (
            status = 'completed'
            AND completed_at IS NOT NULL
            AND completed_by_user_id IS NOT NULL
            AND cancelled_at IS NULL
            AND cancelled_by_user_id IS NULL
          )
        )
      );

      CREATE TABLE sessions (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL,
        token_hash varchar NOT NULL,
        created_at timestamptz NOT NULL,
        last_activity_at timestamptz NOT NULL,
        expires_at timestamptz NOT NULL,
        revoked_at timestamptz NULL,
        CONSTRAINT fk_sessions_user_id FOREIGN KEY (user_id)
          REFERENCES users (id) ON DELETE RESTRICT,
        CONSTRAINT uq_sessions_token_hash UNIQUE (token_hash),
        CONSTRAINT ck_sessions_last_activity CHECK (
          last_activity_at >= created_at
        ),
        CONSTRAINT ck_sessions_expires_at CHECK (expires_at > created_at)
      );

      CREATE TABLE audit_logs (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL,
        action "AuditAction" NOT NULL,
        affected_entity "AuditEntity" NOT NULL,
        affected_record_id uuid NOT NULL,
        created_at timestamptz NOT NULL,
        CONSTRAINT fk_audit_logs_user_id FOREIGN KEY (user_id)
          REFERENCES users (id) ON DELETE RESTRICT
      );

      CREATE INDEX idx_patients_full_name ON patients (full_name);
      CREATE INDEX idx_patients_phone ON patients (phone);
      CREATE INDEX idx_appointments_professional_start_at
        ON appointments (professional_id, start_at);
      CREATE INDEX idx_appointments_patient_id ON appointments (patient_id);
      CREATE INDEX idx_sessions_user_id ON sessions (user_id);
      CREATE INDEX idx_audit_logs_user_id_created_at
        ON audit_logs (user_id, created_at);
      CREATE INDEX idx_recurring_availabilities_professional_weekday
        ON recurring_availabilities (professional_id, weekday);
      CREATE INDEX idx_availability_blocks_professional_period
        ON availability_blocks (professional_id, start_at, end_at);

      ALTER TABLE appointments
        ADD CONSTRAINT ex_appointments_scheduled_professional_overlap
        EXCLUDE USING gist (
          professional_id WITH =,
          tstzrange(start_at, end_at, '[)') WITH &&
        )
        WHERE (status = 'scheduled');

      ALTER TABLE availability_blocks
        ADD CONSTRAINT ex_availability_blocks_professional_overlap
        EXCLUDE USING gist (
          professional_id WITH =,
          tstzrange(start_at, end_at, '[)') WITH &&
        );

      ALTER TABLE recurring_availabilities
        ADD CONSTRAINT ex_recurring_availabilities_professional_weekday_overlap
        EXCLUDE USING gist (
          professional_id WITH =,
          weekday WITH =,
          int4range(
            (EXTRACT(EPOCH FROM start_time) / 60)::integer,
            (EXTRACT(EPOCH FROM end_time) / 60)::integer,
            '[)'
          ) WITH &&
        );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE audit_logs;
      DROP TABLE sessions;
      DROP TABLE appointments;
      DROP TABLE availability_blocks;
      DROP TABLE recurring_availabilities;
      DROP TABLE professionals;
      DROP TABLE patients;
      DROP TABLE users;

      DROP TYPE "AuditEntity";
      DROP TYPE "AuditAction";
      DROP TYPE "WeekDay";
      DROP TYPE "AppointmentStatus";
      DROP TYPE "UserRole";

      DROP EXTENSION IF EXISTS btree_gist;
    `);
  }
}
