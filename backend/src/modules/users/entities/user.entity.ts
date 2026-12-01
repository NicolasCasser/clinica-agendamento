import {
  BeforeInsert,
  BeforeUpdate,
  Check,
  Column,
  Entity,
  PrimaryColumn,
  Unique,
  VersionColumn,
} from 'typeorm';
import { UserRole } from '../../../common/enums/user-role.enum';
import { generateUuid } from '../../../common/utils/uuid';

@Entity({ name: 'users' })
@Unique('uq_users_email', ['email'])
@Check('ck_users_failed_login_attempts', '"failed_login_attempts" >= 0')
@Check('ck_users_version', '"version" >= 1')
export class User {
  @PrimaryColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'name', type: 'varchar', length: 150 })
  name!: string;

  @Column({ name: 'email', type: 'varchar', length: 254 })
  email!: string;

  @Column({ name: 'password_hash', type: 'varchar', select: false })
  passwordHash!: string;

  @Column({
    name: 'role',
    type: 'enum',
    enum: UserRole,
    enumName: 'UserRole',
  })
  role!: UserRole;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'must_change_password', type: 'boolean', default: false })
  mustChangePassword!: boolean;

  @Column({ name: 'failed_login_attempts', type: 'int', default: 0 })
  failedLoginAttempts!: number;

  @Column({ name: 'locked_until', type: 'timestamptz', nullable: true })
  lockedUntil!: Date | null;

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
