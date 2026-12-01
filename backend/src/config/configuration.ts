import { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from './env.validation';

export function getEnvironment(config: ConfigService): EnvironmentVariables {
  return {
    NODE_ENV: config.getOrThrow<EnvironmentVariables['NODE_ENV']>('NODE_ENV'),
    PORT: config.getOrThrow<number>('PORT'),
    CORS_ORIGIN: config.getOrThrow<string>('CORS_ORIGIN'),
    TZ: config.getOrThrow<string>('TZ'),
    DB_HOST: config.getOrThrow<string>('DB_HOST'),
    DB_PORT: config.getOrThrow<number>('DB_PORT'),
    DB_USERNAME: config.getOrThrow<string>('DB_USERNAME'),
    DB_PASSWORD: config.getOrThrow<string>('DB_PASSWORD'),
    DB_DATABASE: config.getOrThrow<string>('DB_DATABASE'),
    DB_LOGGING: config.getOrThrow<boolean>('DB_LOGGING'),
    JWT_SECRET: config.getOrThrow<string>('JWT_SECRET'),
    JWT_ISSUER: config.getOrThrow<string>('JWT_ISSUER'),
    JWT_AUDIENCE: config.getOrThrow<string>('JWT_AUDIENCE'),
  };
}
