import {
  BeforeInsert,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { AuditAction } from '../../../common/enums/audit-action.enum';
import { AuditEntity } from '../../../common/enums/audit-entity.enum';
import { generateUuid } from '../../../common/utils/uuid';
import { User } from '../../users/entities/user.entity';

@Entity({ name: 'audit_logs' })
@Index('idx_audit_logs_user_id_created_at', ['userId', 'createdAt'])
export class AuditLog {
  @PrimaryColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({
    name: 'action',
    type: 'enum',
    enum: AuditAction,
    enumName: 'AuditAction',
  })
  action!: AuditAction;

  @Column({
    name: 'affected_entity',
    type: 'enum',
    enum: AuditEntity,
    enumName: 'AuditEntity',
  })
  affectedEntity!: AuditEntity;

  @Column({ name: 'affected_record_id', type: 'uuid' })
  affectedRecordId!: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_audit_logs_user_id',
  })
  user!: User;

  @BeforeInsert()
  handleBeforeInsert(): void {
    this.id ??= generateUuid();
    this.createdAt ??= new Date();
  }
}
