import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  NormalizeEmail,
  OnlyDigits,
  TrimString,
} from '../../../common/transforms/input.transforms';

export class CreatePatientDto {
  @ApiProperty({ example: 'João da Silva', maxLength: 150 })
  @TrimString()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  fullName!: string;

  @ApiProperty({
    example: '53999999999',
    description: 'Telefone com 8 a 11 dígitos; formatação é removida.',
  })
  @OnlyDigits()
  @IsString()
  @Matches(/^\d{8,11}$/, {
    message: 'O telefone deve conter entre 8 e 11 dígitos.',
  })
  phone!: string;

  @ApiPropertyOptional({ example: 'joao@example.com', maxLength: 254 })
  @IsOptional()
  @NormalizeEmail()
  @IsEmail()
  @MaxLength(254)
  email?: string;
}
