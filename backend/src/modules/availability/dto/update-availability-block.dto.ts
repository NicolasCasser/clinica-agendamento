import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsISO8601, IsInt, IsOptional, Min } from 'class-validator';

export class UpdateAvailabilityBlockDto {
  @ApiPropertyOptional({ example: '2026-12-10T08:00:00-03:00' })
  @IsOptional()
  @IsISO8601()
  startAt?: string;

  @ApiPropertyOptional({ example: '2026-12-10T12:00:00-03:00' })
  @IsOptional()
  @IsISO8601()
  endAt?: string;

  @ApiProperty({ example: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number;
}
