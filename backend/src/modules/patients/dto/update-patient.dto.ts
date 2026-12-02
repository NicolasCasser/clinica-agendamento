import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  NormalizeEmail,
  OnlyDigits,
  TrimString,
} from '../../../common/transforms/input.transforms';

export class UpdatePatientDto {
  @ApiPropertyOptional({ example: 'João da Silva', maxLength: 150 })
  @IsOptional()
  @TrimString()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  fullName?: string;

  @ApiPropertyOptional({ example: '53999999999' })
  @IsOptional()
  @OnlyDigits()
  @IsString()
  @Matches(/^\d{8,11}$/, {
    message: 'O telefone deve conter entre 8 e 11 dígitos.',
  })
  phone?: string;

  @ApiPropertyOptional({
    example: 'joao@example.com',
    nullable: true,
    description: 'Envie null para remover o e-mail.',
  })
  @IsOptional()
  @NormalizeEmail()
  @IsEmail()
  @MaxLength(254)
  email?: string | null;

  @ApiProperty({ example: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number;
}
