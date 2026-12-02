import { ApiProperty } from '@nestjs/swagger';
import { AvailabilityBlock } from '../entities/availability-block.entity';

export class AvailabilityBlockResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  professionalId!: string;

  @ApiProperty()
  startAt!: Date;

  @ApiProperty()
  endAt!: Date;

  @ApiProperty()
  version!: number;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  static fromEntity(block: AvailabilityBlock): AvailabilityBlockResponseDto {
    const dto = new AvailabilityBlockResponseDto();

    dto.id = block.id;
    dto.professionalId = block.professionalId;
    dto.startAt = block.startAt;
    dto.endAt = block.endAt;
    dto.version = block.version;
    dto.createdAt = block.createdAt;
    dto.updatedAt = block.updatedAt;

    return dto;
  }
}
