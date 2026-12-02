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
import { generateUuid } from '../../../common/utils/uuid';
import { Professional } from '../../professionals/entities/professional.entity';

@Entity({ name: 'availability_blocks' })
@Check('ck_availability_blocks_period', '"end_at" > "start_at"')
@Check('ck_availability_blocks_version', '"version" >= 1')
@Index('idx_availability_blocks_professional_period', [
  'professionalId',
  'startAt',
  'endAt',
])
@Exclusion(
  'ex_availability_blocks_professional_overlap',
  `USING gist (
    "professional_id" WITH =,
    tstzrange("start_at", "end_at", '[)') WITH &&
  )`,
)
export class AvailabilityBlock {
  @PrimaryColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'professional_id', type: 'uuid' })
  professionalId!: string;

  @Column({ name: 'start_at', type: 'timestamptz' })
  startAt!: Date;

  @Column({ name: 'end_at', type: 'timestamptz' })
  endAt!: Date;

  @VersionColumn({ name: 'version', type: 'int', default: 1 })
  version!: number;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @ManyToOne(() => Professional, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'professional_id',
    foreignKeyConstraintName: 'fk_availability_blocks_professional_id',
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
