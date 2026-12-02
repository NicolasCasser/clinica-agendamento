import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { AppointmentStatus } from '../../../common/enums/appointment-status.enum';
import { TrimString } from '../../../common/transforms/input.transforms';

export class ListAppointmentsQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({
    example: '2030-01-07',
    description: 'Filtra os agendamentos pelo dia local de início.',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'A data deve estar no formato AAAA-MM-DD.',
  })
  @IsISO8601({ strict: true })
  date?: string;

  @ApiPropertyOptional({ enum: AppointmentStatus })
  @IsOptional()
  @IsEnum(AppointmentStatus)
  status?: AppointmentStatus;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Somente administrador e recepcionista podem filtrar por outro profissional.',
  })
  @IsOptional()
  @IsUUID()
  professionalId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  patientId?: string;

  @ApiPropertyOptional({
    maxLength: 150,
    description: 'Pesquisa pelo nome do paciente ou do profissional.',
  })
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(150)
  search?: string;
}
