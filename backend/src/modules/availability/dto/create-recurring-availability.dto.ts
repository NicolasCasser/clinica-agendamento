import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString, Matches } from 'class-validator';
import { WeekDay } from '../../../common/enums/week-day.enum';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export class CreateRecurringAvailabilityDto {
  @ApiProperty({ enum: WeekDay, example: WeekDay.Monday })
  @IsEnum(WeekDay)
  weekday!: WeekDay;

  @ApiProperty({ example: '08:00' })
  @IsString()
  @Matches(TIME_PATTERN, {
    message: 'O horário inicial deve estar no formato HH:mm.',
  })
  startTime!: string;

  @ApiProperty({ example: '12:00' })
  @IsString()
  @Matches(TIME_PATTERN, {
    message: 'O horário final deve estar no formato HH:mm.',
  })
  endTime!: string;
}
