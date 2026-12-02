import { ApiProperty } from '@nestjs/swagger';
import type { PaginationMeta } from '../../../common/utils/pagination';
import { ProfessionalResponseDto } from './professional-response.dto';

export class PaginationMetaDto implements PaginationMeta {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  pageSize!: number;

  @ApiProperty()
  totalPages!: number;
}

export class PaginatedProfessionalsDto {
  @ApiProperty({ type: [ProfessionalResponseDto] })
  data!: ProfessionalResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
