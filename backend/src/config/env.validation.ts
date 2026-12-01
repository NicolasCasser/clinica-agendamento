export type NodeEnvironment = 'development' | 'test' | 'production';

export interface EnvironmentVariables {
  NODE_ENV: NodeEnvironment;
  PORT: number;
  CORS_ORIGIN: string;
  TZ: string;
  DB_HOST: string;
  DB_PORT: number;
  DB_USERNAME: string;
  DB_PASSWORD: string;
  DB_DATABASE: string;
  DB_LOGGING: boolean;
  JWT_SECRET: string;
  JWT_ISSUER: string;
  JWT_AUDIENCE: string;
}

const NODE_ENVIRONMENTS: NodeEnvironment[] = [
  'development',
  'test',
  'production',
];

const MIN_JWT_SECRET_LENGTH = 32;

function getString(
  config: Record<string, unknown>,
  key: string,
  defaultValue?: string,
): string {
  const value = config[key];

  if (value === undefined || value === null || value === '') {
    if (defaultValue !== undefined) {
      return defaultValue;
    }

    throw new Error(`Variável de ambiente obrigatória não definida: ${key}`);
  }

  if (typeof value !== 'string') {
    throw new Error(`Variável de ambiente inválida: ${key} deve ser texto`);
  }

  return value;
}

function getInteger(
  config: Record<string, unknown>,
  key: string,
  defaultValue?: number,
): number {
  const rawValue = config[key];

  if (rawValue === undefined || rawValue === null || rawValue === '') {
    if (defaultValue !== undefined) {
      return defaultValue;
    }

    throw new Error(`Variável de ambiente obrigatória não definida: ${key}`);
  }

  const value = Number(rawValue);

  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error(
      `Variável de ambiente inválida: ${key} deve ser um inteiro entre 1 e 65535`,
    );
  }

  return value;
}

function getBoolean(
  config: Record<string, unknown>,
  key: string,
  defaultValue = false,
): boolean {
  const rawValue = config[key];

  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return defaultValue;
  }

  if (typeof rawValue === 'boolean') {
    return rawValue;
  }

  if (rawValue === 'true') {
    return true;
  }

  if (rawValue === 'false') {
    return false;
  }

  throw new Error(
    `Variável de ambiente inválida: ${key} deve ser "true" ou "false"`,
  );
}

export function validateEnvironment(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const nodeEnv = getString(config, 'NODE_ENV', 'development');

  if (!NODE_ENVIRONMENTS.includes(nodeEnv as NodeEnvironment)) {
    throw new Error(
      `Variável de ambiente inválida: NODE_ENV deve ser uma de ${NODE_ENVIRONMENTS.join(
        ', ',
      )}`,
    );
  }

  const jwtSecret = getString(config, 'JWT_SECRET');

  if (jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `Variável de ambiente inválida: JWT_SECRET deve ter pelo menos ${MIN_JWT_SECRET_LENGTH} caracteres`,
    );
  }

  return {
    NODE_ENV: nodeEnv as NodeEnvironment,
    PORT: getInteger(config, 'PORT', 3000),
    CORS_ORIGIN: getString(config, 'CORS_ORIGIN', 'http://localhost:5173'),
    TZ: getString(config, 'TZ', 'America/Sao_Paulo'),
    DB_HOST: getString(config, 'DB_HOST'),
    DB_PORT: getInteger(config, 'DB_PORT', 5432),
    DB_USERNAME: getString(config, 'DB_USERNAME'),
    DB_PASSWORD: getString(config, 'DB_PASSWORD'),
    DB_DATABASE: getString(config, 'DB_DATABASE'),
    DB_LOGGING: getBoolean(config, 'DB_LOGGING'),
    JWT_SECRET: jwtSecret,
    JWT_ISSUER: getString(config, 'JWT_ISSUER', 'consultafacil-api'),
    JWT_AUDIENCE: getString(config, 'JWT_AUDIENCE', 'consultafacil-web'),
  };
}
