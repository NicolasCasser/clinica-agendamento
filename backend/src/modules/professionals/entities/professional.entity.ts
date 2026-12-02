import {
  BeforeInsert,
  BeforeUpdate,
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
  VersionColumn,
} from 'typeorm';
import { generateUuid } from '../../../common/utils/uuid';
import { User } from '../../users/entities/user.entity';

@Entity({ name: 'professionals' })
@Unique('uq_professionals_user_id', ['userId'])
@Check(
  'ck_professionals_duration',
  '"default_appointment_duration_minutes" BETWEEN 5 AND 240',
)
@Check('ck_professionals_version', '"version" >= 1')
export class Professional {
  @PrimaryColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId!: string | null;

  @Column({ name: 'name', type: 'varchar', length: 150 })
  name!: string;

  @Column({ name: 'default_appointment_duration_minutes', type: 'int' })
  defaultAppointmentDurationMinutes!: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @VersionColumn({ name: 'version', type: 'int', default: 1 })
  version!: number;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_professionals_user_id',
  })
  user!: User | null;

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
