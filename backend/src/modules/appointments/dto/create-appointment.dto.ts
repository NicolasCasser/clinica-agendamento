import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601, IsUUID } from 'class-validator';

export class CreateAppointmentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Paciente ativo que será atendido.',
  })
  @IsUUID()
  patientId!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Profissional ativo responsável pelo atendimento.',
  })
  @IsUUID()
  professionalId!: string;

  @ApiProperty({
    example: '2030-01-07T10:00:00-03:00',
    description:
      'Instante inicial do agendamento. O término é calculado pela duração padrão do profissional.',
  })
  @IsISO8601()
  startAt!: string;
}
