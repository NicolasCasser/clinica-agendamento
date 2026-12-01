import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { validateEnvironment } from '../config/env.validation';
import { createPostgresOptions } from './typeorm.options';

function loadLocalEnvironment(): void {
  const candidates = [
    join(__dirname, '..', '..', '.env'),
    join(process.cwd(), '.env'),
    join(process.cwd(), 'backend', '.env'),
  ];

  const envFile = candidates.find((candidate) => existsSync(candidate));

  if (envFile) {
    process.loadEnvFile(envFile);
  }
}

loadLocalEnvironment();

const environment = validateEnvironment(process.env);

export default new DataSource({
  ...createPostgresOptions(environment),
  entities: [join(__dirname, '..', '**', '*.entity.{ts,js}')],
  migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
});
