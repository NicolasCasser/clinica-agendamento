import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601 } from 'class-validator';

export class CreateAvailabilityBlockDto {
  @ApiProperty({
    example: '2026-12-10T08:00:00-03:00',
    description: 'Instante inicial do bloqueio.',
  })
  @IsISO8601()
  startAt!: string;

  @ApiProperty({
    example: '2026-12-10T12:00:00-03:00',
    description: 'Instante final do bloqueio.',
  })
  @IsISO8601()
  endAt!: string;
}
