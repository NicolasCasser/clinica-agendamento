import { ApiProperty } from '@nestjs/swagger';
import { WeekDay } from '../../../common/enums/week-day.enum';
import { RecurringAvailability } from '../entities/recurring-availability.entity';

export class RecurringAvailabilityResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  professionalId!: string;

  @ApiProperty({ enum: WeekDay })
  weekday!: WeekDay;

  @ApiProperty({ example: '08:00' })
  startTime!: string;

  @ApiProperty({ example: '12:00' })
  endTime!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  static fromEntity(
    availability: RecurringAvailability,
  ): RecurringAvailabilityResponseDto {
    const dto = new RecurringAvailabilityResponseDto();

    dto.id = availability.id;
    dto.professionalId = availability.professionalId;
    dto.weekday = availability.weekday;
    dto.startTime = availability.startTime.slice(0, 5);
    dto.endTime = availability.endTime.slice(0, 5);
    dto.version = availability.version;
    dto.createdAt = availability.createdAt;
    dto.updatedAt = availability.updatedAt;

    return dto;
  }
}
