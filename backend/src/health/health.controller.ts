import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { Public } from '../common/decorators/public.decorator';

export interface HealthCheckResponse {
  status: 'ok';
  database: 'up';
  timestamp: string;
}

@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  @Get()
  @ApiOperation({ summary: 'Verifica a disponibilidade da API e do banco' })
  @ApiOkResponse({
    description: 'API e banco de dados disponíveis.',
    schema: {
      example: {
        status: 'ok',
        database: 'up',
        timestamp: '2026-12-01T12:00:00.000Z',
      },
    },
  })
  async check(): Promise<HealthCheckResponse> {
    try {
      await this.dataSource.query('SELECT 1');
    } catch {
      throw new ServiceUnavailableException('Banco de dados indisponível.');
    }

    return {
      status: 'ok',
      database: 'up',
      timestamp: new Date().toISOString(),
    };
  }
}
