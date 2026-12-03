import * as bcrypt from 'bcrypt';
import { isEmail } from 'class-validator';
import {
  BCRYPT_SALT_ROUNDS,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../../common/constants/security.constants';
import { UserRole } from '../../common/enums/user-role.enum';
import { normalizeEmail } from '../../common/utils/normalize-email';
import { User } from '../../modules/users/entities/user.entity';
import dataSource from '../data-source';

const DEFAULT_ADMIN_NAME = 'Administrador';
const DEFAULT_ADMIN_EMAIL = 'admin@clinica.example';
const RESET_PASSWORD_FLAG = '--reset-password';

function readString(key: string, fallback?: string): string {
  const value = process.env[key]?.trim();

  if (!value) {
    if (fallback !== undefined) {
      return fallback;
    }

    throw new Error(`Variável de ambiente obrigatória não definida: ${key}`);
  }

  return value;
}

function readPassword(): string {
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!password) {
    throw new Error(
      'Variável de ambiente obrigatória não definida: SEED_ADMIN_PASSWORD',
    );
  }

  if (
    password.length < PASSWORD_MIN_LENGTH ||
    password.length > PASSWORD_MAX_LENGTH
  ) {
    throw new Error(
      `SEED_ADMIN_PASSWORD deve ter entre ${PASSWORD_MIN_LENGTH} e ${PASSWORD_MAX_LENGTH} caracteres.`,
    );
  }

  return password;
}

function readBoolean(key: string, fallback: boolean): boolean {
  const value = process.env[key]?.trim().toLowerCase();

  if (!value) {
    return fallback;
  }

  if (value === 'true') {
    return true;
  }

  if (value === 'false') {
    return false;
  }

  throw new Error(
    `Variável de ambiente inválida: ${key} deve ser "true" ou "false".`,
  );
}

function readAdminName(): string {
  const name = readString('SEED_ADMIN_NAME', DEFAULT_ADMIN_NAME);

  if (name.length > 150) {
    throw new Error('SEED_ADMIN_NAME deve ter no máximo 150 caracteres.');
  }

  return name;
}

function readAdminEmail(): string {
  const email = normalizeEmail(
    readString('SEED_ADMIN_EMAIL', DEFAULT_ADMIN_EMAIL),
  );

  if (email.length > 254 || !isEmail(email)) {
    throw new Error('SEED_ADMIN_EMAIL deve ser um e-mail válido.');
  }

  return email;
}

async function main(): Promise<void> {
  const resetPassword = process.argv.includes(RESET_PASSWORD_FLAG);
  const email = readAdminEmail();

  await dataSource.initialize();

  try {
    const repository = dataSource.getRepository(User);
    const existing = await repository.findOne({ where: { email } });

    if (!existing) {
      const name = readAdminName();
      const password = readPassword();
      const mustChangePassword = readBoolean(
        'SEED_ADMIN_MUST_CHANGE_PASSWORD',
        true,
      );

      const user = repository.create({
        name,
        email,
        passwordHash: await bcrypt.hash(password, BCRYPT_SALT_ROUNDS),
        role: UserRole.Administrator,
        isActive: true,
        mustChangePassword,
        failedLoginAttempts: 0,
        lockedUntil: null,
      });

      await repository.save(user);
      console.log(`Administrador criado: ${email}`);
      return;
    }

    if (existing.role !== UserRole.Administrator) {
      throw new Error(
        `Já existe um usuário com o e-mail ${email}, mas o papel é "${existing.role}", não "administrator". Nada foi alterado.`,
      );
    }

    if (!resetPassword) {
      console.log(`Administrador já existe: ${email}. Nada foi alterado.`);

      if (!existing.isActive) {
        console.log(
          'Atenção: a conta está inativa. O seed não altera o estado da conta.',
        );
      }

      console.log(
        `Use "npm run seed:admin -- ${RESET_PASSWORD_FLAG}" para redefinir a senha.`,
      );
      return;
    }

    const password = readPassword();
    const mustChangePassword = readBoolean(
      'SEED_ADMIN_MUST_CHANGE_PASSWORD',
      true,
    );

    existing.passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    existing.mustChangePassword = mustChangePassword;
    existing.failedLoginAttempts = 0;
    existing.lockedUntil = null;
    existing.updatedAt = new Date();

    await repository.save(existing);
    console.log(`Senha do administrador redefinida: ${email}`);
  } finally {
    await dataSource.destroy();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
