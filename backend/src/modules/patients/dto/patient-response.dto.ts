import { ApiProperty } from '@nestjs/swagger';
import { Patient } from '../entities/patient.entity';

export class PatientResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  fullName!: string;

  @ApiProperty()
  phone!: string;

  @ApiProperty({ nullable: true })
  email!: string | null;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty()
  version!: number;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  static fromEntity(patient: Patient): PatientResponseDto {
    const dto = new PatientResponseDto();

    dto.id = patient.id;
    dto.fullName = patient.fullName;
    dto.phone = patient.phone;
    dto.email = patient.email;
    dto.isActive = patient.isActive;
    dto.version = patient.version;
    dto.createdAt = patient.createdAt;
    dto.updatedAt = patient.updatedAt;

    return dto;
  }
}
