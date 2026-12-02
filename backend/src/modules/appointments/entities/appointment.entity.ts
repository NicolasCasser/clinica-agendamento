import {
  BeforeInsert,
  BeforeUpdate,
  Check,
  Column,
  Entity,
  Exclusion,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { AppointmentStatus } from '../../../common/enums/appointment-status.enum';
import { generateUuid } from '../../../common/utils/uuid';
import { Patient } from '../../patients/entities/patient.entity';
import { Professional } from '../../professionals/entities/professional.entity';
import { User } from '../../users/entities/user.entity';

@Entity({ name: 'appointments' })
@Check('ck_appointments_period', '"end_at" > "start_at"')
@Check(
  'ck_appointments_status_fields',
  `(("status" = 'scheduled'
     AND "cancelled_at" IS NULL
     AND "cancelled_by_user_id" IS NULL
     AND "completed_at" IS NULL
     AND "completed_by_user_id" IS NULL)
   OR ("status" = 'cancelled'
     AND "cancelled_at" IS NOT NULL
     AND "cancelled_by_user_id" IS NOT NULL
     AND "completed_at" IS NULL
     AND "completed_by_user_id" IS NULL)
   OR ("status" = 'completed'
     AND "completed_at" IS NOT NULL
     AND "completed_by_user_id" IS NOT NULL
     AND "cancelled_at" IS NULL
     AND "cancelled_by_user_id" IS NULL))`,
)
@Index('idx_appointments_professional_start_at', ['professionalId', 'startAt'])
@Index('idx_appointments_patient_id', ['patientId'])
@Exclusion(
  'ex_appointments_scheduled_professional_overlap',
  `USING gist (
    "professional_id" WITH =,
    tstzrange("start_at", "end_at", '[)') WITH &&
  ) WHERE ("status" = 'scheduled')`,
)
export class Appointment {
  @PrimaryColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'patient_id', type: 'uuid' })
  patientId!: string;

  @Column({ name: 'professional_id', type: 'uuid' })
  professionalId!: string;

  @Column({ name: 'start_at', type: 'timestamptz' })
  startAt!: Date;

  @Column({ name: 'end_at', type: 'timestamptz' })
  endAt!: Date;

  @Column({
    name: 'status',
    type: 'enum',
    enum: AppointmentStatus,
    enumName: 'AppointmentStatus',
  })
  status!: AppointmentStatus;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt!: Date | null;

  @Column({ name: 'cancelled_by_user_id', type: 'uuid', nullable: true })
  cancelledByUserId!: string | null;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @Column({ name: 'completed_by_user_id', type: 'uuid', nullable: true })
  completedByUserId!: string | null;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @ManyToOne(() => Patient, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'patient_id',
    foreignKeyConstraintName: 'fk_appointments_patient_id',
  })
  patient!: Patient;

  @ManyToOne(() => Professional, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'professional_id',
    foreignKeyConstraintName: 'fk_appointments_professional_id',
  })
  professional!: Professional;

  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({
    name: 'cancelled_by_user_id',
    foreignKeyConstraintName: 'fk_appointments_cancelled_by_user_id',
  })
  cancelledByUser!: User | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({
    name: 'completed_by_user_id',
    foreignKeyConstraintName: 'fk_appointments_completed_by_user_id',
  })
  completedByUser!: User | null;

  @BeforeInsert()
  handleBeforeInsert(): void {
    const now = new Date();

    this.id ??= generateUuid();
    this.createdAt ??= now;
    this.updatedAt ??= now;
  }

  @BeforeUpdate()
  handleBeforeUpdate(): void {
    this.updatedAt = new Date();
  }
}
