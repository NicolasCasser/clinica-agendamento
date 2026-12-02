import { ApiProperty } from '@nestjs/swagger';
import { AvailabilityBlockResponseDto } from './availability-block-response.dto';
import { RecurringAvailabilityResponseDto } from './recurring-availability-response.dto';

export class AvailabilityResponseDto {
  @ApiProperty({ type: [RecurringAvailabilityResponseDto] })
  recurringAvailabilities!: RecurringAvailabilityResponseDto[];

  @ApiProperty({ type: [AvailabilityBlockResponseDto] })
  blocks!: AvailabilityBlockResponseDto[];
}
