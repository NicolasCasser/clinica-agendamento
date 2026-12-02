import { ApiProperty } from '@nestjs/swagger';
import { AppointmentStatus } from '../../../common/enums/appointment-status.enum';
import { Appointment } from '../entities/appointment.entity';

export class AppointmentResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  patientId!: string;

  @ApiProperty()
  patientName!: string;

  @ApiProperty()
  professionalId!: string;

  @ApiProperty()
  professionalName!: string;

  @ApiProperty()
  startAt!: Date;

  @ApiProperty()
  endAt!: Date;

  @ApiProperty({ enum: AppointmentStatus })
  status!: AppointmentStatus;

  @ApiProperty({ nullable: true })
  cancelledAt!: Date | null;

  @ApiProperty({ nullable: true })
  cancelledByUserId!: string | null;

  @ApiProperty({ nullable: true })
  completedAt!: Date | null;

  @ApiProperty({ nullable: true })
  completedByUserId!: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  static fromEntity(appointment: Appointment): AppointmentResponseDto {
    const dto = new AppointmentResponseDto();

    dto.id = appointment.id;
    dto.patientId = appointment.patientId;
    dto.patientName = appointment.patient.fullName;
    dto.professionalId = appointment.professionalId;
    dto.professionalName = appointment.professional.name;
    dto.startAt = appointment.startAt;
    dto.endAt = appointment.endAt;
    dto.status = appointment.status;
    dto.cancelledAt = appointment.cancelledAt;
    dto.cancelledByUserId = appointment.cancelledByUserId;
    dto.completedAt = appointment.completedAt;
    dto.completedByUserId = appointment.completedByUserId;
    dto.createdAt = appointment.createdAt;
    dto.updatedAt = appointment.updatedAt;

    return dto;
  }
}
