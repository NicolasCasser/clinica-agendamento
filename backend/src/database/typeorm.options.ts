import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { DataSourceOptions, LogLevel } from 'typeorm';
import type { EnvironmentVariables } from '../config/env.validation';

const POSTGRES_TIME_ZONE = 'America/Sao_Paulo';

export function createPostgresOptions(
  env: EnvironmentVariables,
): DataSourceOptions {
  const logging: LogLevel[] = env.DB_LOGGING
    ? ['error', 'warn', 'query']
    : ['error', 'warn'];

  return {
    type: 'postgres',
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    database: env.DB_DATABASE,
    synchronize: false,
    migrationsRun: false,
    logging,
    extra: {
      options: `-c timezone=${POSTGRES_TIME_ZONE}`,
    },
  };
}

export function createTypeOrmModuleOptions(
  env: EnvironmentVariables,
): TypeOrmModuleOptions {
  return {
    ...createPostgresOptions(env),
    autoLoadEntities: true,
  };
}
