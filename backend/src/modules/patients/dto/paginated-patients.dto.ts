import { ApiProperty } from '@nestjs/swagger';
import type { PaginationMeta } from '../../../common/utils/pagination';
import { PatientResponseDto } from './patient-response.dto';

export class PatientPaginationMetaDto implements PaginationMeta {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  pageSize!: number;

  @ApiProperty()
  totalPages!: number;
}

export class PaginatedPatientsDto {
  @ApiProperty({ type: [PatientResponseDto] })
  data!: PatientResponseDto[];

  @ApiProperty({ type: PatientPaginationMetaDto })
  meta!: PatientPaginationMetaDto;
}
