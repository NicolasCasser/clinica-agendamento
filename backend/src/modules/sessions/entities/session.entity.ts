import {
  BeforeInsert,
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
} from 'typeorm';
import { generateUuid } from '../../../common/utils/uuid';
import { User } from '../../users/entities/user.entity';

@Entity({ name: 'sessions' })
@Unique('uq_sessions_token_hash', ['tokenHash'])
@Check('ck_sessions_last_activity', '"last_activity_at" >= "created_at"')
@Check('ck_sessions_expires_at', '"expires_at" > "created_at"')
@Index('idx_sessions_user_id', ['userId'])
export class Session {
  @PrimaryColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'token_hash', type: 'varchar', select: false })
  tokenHash!: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'last_activity_at', type: 'timestamptz' })
  lastActivityAt!: Date;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_sessions_user_id',
  })
  user!: User;

  @BeforeInsert()
  handleBeforeInsert(): void {
    const now = new Date();

    this.id ??= generateUuid();
    this.createdAt ??= now;
    this.lastActivityAt ??= this.createdAt;
  }
}
