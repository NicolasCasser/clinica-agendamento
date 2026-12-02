import {
  BeforeInsert,
  BeforeUpdate,
  Check,
  Column,
  Entity,
  Index,
  PrimaryColumn,
  VersionColumn,
} from 'typeorm';
import { generateUuid } from '../../../common/utils/uuid';

@Entity({ name: 'patients' })
@Check('ck_patients_version', '"version" >= 1')
@Index('idx_patients_full_name', ['fullName'])
@Index('idx_patients_phone', ['phone'])
export class Patient {
  @PrimaryColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'full_name', type: 'varchar', length: 150 })
  fullName!: string;

  @Column({ name: 'phone', type: 'varchar', length: 11 })
  phone!: string;

  @Column({ name: 'email', type: 'varchar', length: 254, nullable: true })
  email!: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @VersionColumn({ name: 'version', type: 'int', default: 1 })
  version!: number;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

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
