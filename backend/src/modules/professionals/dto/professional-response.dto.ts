import { ApiProperty } from '@nestjs/swagger';
import { Professional } from '../entities/professional.entity';

export class ProfessionalResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ nullable: true })
  userId!: string | null;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  defaultAppointmentDurationMinutes!: number;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty()
  version!: number;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  static fromEntity(professional: Professional): ProfessionalResponseDto {
    const dto = new ProfessionalResponseDto();

    dto.id = professional.id;
    dto.userId = professional.userId;
    dto.name = professional.name;
    dto.defaultAppointmentDurationMinutes =
      professional.defaultAppointmentDurationMinutes;
    dto.isActive = professional.isActive;
    dto.version = professional.version;
    dto.createdAt = professional.createdAt;
    dto.updatedAt = professional.updatedAt;

    return dto;
  }
}
