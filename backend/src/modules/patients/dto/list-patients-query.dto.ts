import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import {
  OnlyDigits,
  ToBoolean,
  TrimString,
} from '../../../common/transforms/input.transforms';

export class ListPatientsQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({
    maxLength: 150,
    description: 'Pesquisa por nome ou telefone.',
  })
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(150)
  search?: string;

  @ApiPropertyOptional({ example: '53999999999' })
  @IsOptional()
  @OnlyDigits()
  @IsString()
  @Matches(/^\d{8,11}$/, {
    message: 'O telefone deve conter entre 8 e 11 dígitos.',
  })
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  isActive?: boolean;
}
