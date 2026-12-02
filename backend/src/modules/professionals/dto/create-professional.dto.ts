import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { TrimString } from '../../../common/transforms/input.transforms';

export class CreateProfessionalDto {
  @ApiProperty({ example: 'Dra. Ana Souza', maxLength: 150 })
  @TrimString()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name!: string;

  @ApiProperty({ example: 30, minimum: 5, maximum: 240 })
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(240)
  defaultAppointmentDurationMinutes!: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Conta com papel professional ainda não vinculada a outro registro.',
  })
  @IsOptional()
  @IsUUID()
  userId?: string;
}
