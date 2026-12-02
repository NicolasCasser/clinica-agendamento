import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';
import { WeekDay } from '../../../common/enums/week-day.enum';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export class UpdateRecurringAvailabilityDto {
  @ApiPropertyOptional({ enum: WeekDay, example: WeekDay.Tuesday })
  @IsOptional()
  @IsEnum(WeekDay)
  weekday?: WeekDay;

  @ApiPropertyOptional({ example: '08:00' })
  @IsOptional()
  @IsString()
  @Matches(TIME_PATTERN, {
    message: 'O horário inicial deve estar no formato HH:mm.',
  })
  startTime?: string;

  @ApiPropertyOptional({ example: '12:00' })
  @IsOptional()
  @IsString()
  @Matches(TIME_PATTERN, {
    message: 'O horário final deve estar no formato HH:mm.',
  })
  endTime?: string;

  @ApiProperty({ example: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number;
}
