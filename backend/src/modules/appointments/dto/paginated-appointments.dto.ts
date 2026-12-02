import { ApiProperty } from '@nestjs/swagger';
import type { PaginationMeta } from '../../../common/utils/pagination';
import { AppointmentResponseDto } from './appointment-response.dto';

export class AppointmentPaginationMetaDto implements PaginationMeta {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  pageSize!: number;

  @ApiProperty()
  totalPages!: number;
}

export class PaginatedAppointmentsDto {
  @ApiProperty({ type: [AppointmentResponseDto] })
  data!: AppointmentResponseDto[];

  @ApiProperty({ type: AppointmentPaginationMetaDto })
  meta!: AppointmentPaginationMetaDto;
}
