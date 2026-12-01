import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { STATUS_CODES } from 'node:http';
import type { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

interface ErrorResponseBody {
  statusCode: number;
  error: string;
  message: string | string[];
  timestamp: string;
  path: string;
}

interface PostgresDriverError {
  code?: string;
  detail?: string;
}

interface PostgresErrorMapping {
  statusCode: number;
  message: string;
}

const POSTGRES_ERROR_MAPPINGS: Record<string, PostgresErrorMapping> = {
  '23505': {
    statusCode: HttpStatus.CONFLICT,
    message: 'Já existe um registro com os dados informados.',
  },
  '23P01': {
    statusCode: HttpStatus.CONFLICT,
    message: 'Já existe um registro que conflita com o período informado.',
  },
  '23503': {
    statusCode: HttpStatus.BAD_REQUEST,
    message: 'A operação referencia um registro inexistente.',
  },
  '23514': {
    statusCode: HttpStatus.BAD_REQUEST,
    message: 'Os dados informados não atendem às regras de integridade.',
  },
  '22P02': {
    statusCode: HttpStatus.BAD_REQUEST,
    message: 'Identificador ou valor inválido.',
  },
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getStatusText(statusCode: number): string {
  return STATUS_CODES[statusCode] ?? 'Error';
}

function getPostgresDriverError(
  exception: unknown,
): PostgresDriverError | null {
  if (!(exception instanceof QueryFailedError)) {
    return null;
  }

  const driverError: unknown = exception.driverError;

  if (!isObject(driverError)) {
    return null;
  }

  return {
    code: typeof driverError.code === 'string' ? driverError.code : undefined,
    detail:
      typeof driverError.detail === 'string' ? driverError.detail : undefined,
  };
}

function getHttpExceptionDetails(exception: HttpException): {
  message: string | string[];
  error: string;
} {
  const statusCode = exception.getStatus();
  const response = exception.getResponse();
  let message: string | string[] = exception.message;
  let error = getStatusText(statusCode);

  if (typeof response === 'string') {
    message = response;
  } else if (isObject(response)) {
    if (typeof response.message === 'string') {
      message = response.message;
    } else if (
      Array.isArray(response.message) &&
      response.message.every((item) => typeof item === 'string')
    ) {
      message = response.message;
    }

    if (typeof response.error === 'string') {
      error = response.error;
    }
  }

  return { message, error };
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<Request>();
    const response = context.getResponse<Response>();

    const { statusCode, error, message } = this.resolve(exception);

    const body: ErrorResponseBody = {
      statusCode,
      error,
      message,
      timestamp: new Date().toISOString(),
      path: request.originalUrl || request.url,
    };

    response.status(statusCode).json(body);
  }

  private resolve(exception: unknown): {
    statusCode: number;
    error: string;
    message: string | string[];
  } {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const details = getHttpExceptionDetails(exception);

      return { statusCode, ...details };
    }

    const postgresError = getPostgresDriverError(exception);

    if (postgresError?.code) {
      const mapping = POSTGRES_ERROR_MAPPINGS[postgresError.code];

      if (mapping) {
        const statusCode =
          postgresError.code === '23503' &&
          postgresError.detail?.includes('is still referenced')
            ? HttpStatus.CONFLICT
            : mapping.statusCode;

        return {
          statusCode,
          error: getStatusText(statusCode),
          message: mapping.message,
        };
      }
    }

    this.logger.error(
      exception instanceof Error ? exception.message : String(exception),
      exception instanceof Error ? exception.stack : undefined,
    );

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: getStatusText(HttpStatus.INTERNAL_SERVER_ERROR),
      message: 'Erro interno do servidor.',
    };
  }
}
