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
  VersionColumn,
} from 'typeorm';
import { WeekDay } from '../../../common/enums/week-day.enum';
import { generateUuid } from '../../../common/utils/uuid';
import { Professional } from '../../professionals/entities/professional.entity';

@Entity({ name: 'recurring_availabilities' })
@Check('ck_recurring_availabilities_period', '"end_time" > "start_time"')
@Check('ck_recurring_availabilities_version', '"version" >= 1')
@Index('idx_recurring_availabilities_professional_weekday', [
  'professionalId',
  'weekday',
])
@Exclusion(
  'ex_recurring_availabilities_professional_weekday_overlap',
  `USING gist (
    "professional_id" WITH =,
    "weekday" WITH =,
    int4range(
      (EXTRACT(EPOCH FROM "start_time") / 60)::integer,
      (EXTRACT(EPOCH FROM "end_time") / 60)::integer,
      '[)'
    ) WITH &&
  )`,
)
export class RecurringAvailability {
  @PrimaryColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'professional_id', type: 'uuid' })
  professionalId!: string;

  @Column({
    name: 'weekday',
    type: 'enum',
    enum: WeekDay,
    enumName: 'WeekDay',
  })
  weekday!: WeekDay;

  @Column({ name: 'start_time', type: 'time', precision: 0 })
  startTime!: string;

  @Column({ name: 'end_time', type: 'time', precision: 0 })
  endTime!: string;

  @VersionColumn({ name: 'version', type: 'int', default: 1 })
  version!: number;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @ManyToOne(() => Professional, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'professional_id',
    foreignKeyConstraintName: 'fk_recurring_availabilities_professional_id',
  })
  professional!: Professional;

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
