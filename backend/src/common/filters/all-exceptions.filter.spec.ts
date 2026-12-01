import { ArgumentsHost, BadRequestException, Logger } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { AllExceptionsFilter } from './all-exceptions.filter';

interface MockResponse {
  status: jest.Mock;
  json: jest.Mock;
}

function createHttpHost(): {
  host: ArgumentsHost;
  response: MockResponse;
} {
  const response: MockResponse = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  };

  const request = {
    originalUrl: '/api/recurso',
    url: '/api/recurso',
  };

  const host = {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;

  return { host, response };
}

describe('AllExceptionsFilter', () => {
  let filter: AllExceptionsFilter;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    filter = new AllExceptionsFilter();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('formata uma HttpException no envelope padrão', () => {
    const { host, response } = createHttpHost();

    filter.catch(new BadRequestException('Dados inválidos.'), host);

    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Dados inválidos.',
        path: '/api/recurso',
      }),
    );
  });

  it('converte violação de unicidade do PostgreSQL em 409 sem expor detalhes', () => {
    const { host, response } = createHttpHost();
    const driverError = Object.assign(new Error('duplicate key'), {
      code: '23505',
      detail: 'Key (email)=(admin@example.com) already exists.',
    });

    filter.catch(new QueryFailedError('INSERT', [], driverError), host);

    expect(response.status).toHaveBeenCalledWith(409);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 409,
        error: 'Conflict',
        message: 'Já existe um registro com os dados informados.',
      }),
    );
  });

  it('converte conflito de exclusão em 409', () => {
    const { host, response } = createHttpHost();
    const driverError = Object.assign(new Error('conflict'), {
      code: '23P01',
      detail: 'Conflicting key value violates exclusion constraint.',
    });

    filter.catch(new QueryFailedError('INSERT', [], driverError), host);

    expect(response.status).toHaveBeenCalledWith(409);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 409,
        error: 'Conflict',
        message: 'Já existe um registro que conflita com o período informado.',
      }),
    );
  });

  it('não expõe detalhes de erros inesperados', () => {
    const { host, response } = createHttpHost();

    filter.catch(new Error('SELECT * FROM tabela_secreta'), host);

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        error: 'Internal Server Error',
        message: 'Erro interno do servidor.',
      }),
    );
    expect(response.json).not.toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'SELECT * FROM tabela_secreta',
      }),
    );
  });
});
