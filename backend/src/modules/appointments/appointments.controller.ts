import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums/user-role.enum';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AppointmentsService } from './appointments.service';
import { AppointmentResponseDto } from './dto/appointment-response.dto';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { ListAppointmentsQueryDto } from './dto/list-appointments-query.dto';
import { PaginatedAppointmentsDto } from './dto/paginated-appointments.dto';

@ApiTags('appointments')
@ApiBearerAuth()
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Post()
  @Roles(UserRole.Administrator, UserRole.Receptionist)
  @ApiOperation({
    summary:
      'Cria um agendamento calculando o término pela duração do profissional',
  })
  @ApiCreatedResponse({ type: AppointmentResponseDto })
  @ApiBadRequestResponse({
    description:
      'Paciente ou profissional inativo, início no passado ou dados inválidos.',
  })
  @ApiConflictResponse({
    description: 'Horário fora da disponibilidade, bloqueado ou já ocupado.',
  })
  @ApiForbiddenResponse({
    description: 'Apenas administradores e recepcionistas.',
  })
  @ApiNotFoundResponse({
    description: 'Paciente ou profissional não encontrado.',
  })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async create(
    @Body() input: CreateAppointmentDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AppointmentResponseDto> {
    const appointment = await this.appointmentsService.create(input, user);

    return AppointmentResponseDto.fromEntity(appointment);
  }

  @Get()
  @ApiOperation({
    summary:
      'Consulta agendas com filtros por data, status, paciente e profissional',
  })
  @ApiOkResponse({ type: PaginatedAppointmentsDto })
  @ApiBadRequestResponse({ description: 'Filtros inválidos.' })
  @ApiForbiddenResponse({
    description: 'Profissional tentando consultar a agenda de outro.',
  })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async findAll(
    @Query() query: ListAppointmentsQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PaginatedAppointmentsDto> {
    const result = await this.appointmentsService.findAll(query, user);

    return {
      data: result.data.map((appointment) =>
        AppointmentResponseDto.fromEntity(appointment),
      ),
      meta: result.meta,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consulta um agendamento' })
  @ApiOkResponse({ type: AppointmentResponseDto })
  @ApiForbiddenResponse({
    description: 'Profissional tentando acessar agendamento de outro.',
  })
  @ApiNotFoundResponse({ description: 'Agendamento não encontrado.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async findById(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AppointmentResponseDto> {
    const appointment = await this.appointmentsService.findByIdForUser(
      id,
      user,
    );

    return AppointmentResponseDto.fromEntity(appointment);
  }

  @Patch(':id/cancel')
  @Roles(UserRole.Administrator, UserRole.Receptionist)
  @ApiOperation({ summary: 'Cancela um agendamento agendado' })
  @ApiOkResponse({ type: AppointmentResponseDto })
  @ApiConflictResponse({ description: 'Agendamento não está agendado.' })
  @ApiForbiddenResponse({
    description: 'Apenas administradores e recepcionistas.',
  })
  @ApiNotFoundResponse({ description: 'Agendamento não encontrado.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AppointmentResponseDto> {
    const appointment = await this.appointmentsService.cancel(id, user);

    return AppointmentResponseDto.fromEntity(appointment);
  }

  @Patch(':id/complete')
  @Roles(UserRole.Administrator, UserRole.Professional)
  @ApiOperation({
    summary: 'Conclui um agendamento agendado do próprio profissional',
  })
  @ApiOkResponse({ type: AppointmentResponseDto })
  @ApiConflictResponse({ description: 'Agendamento não está agendado.' })
  @ApiForbiddenResponse({
    description:
      'Recepcionista ou profissional tentando concluir agendamento de outro.',
  })
  @ApiNotFoundResponse({ description: 'Agendamento não encontrado.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async complete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AppointmentResponseDto> {
    const appointment = await this.appointmentsService.complete(id, user);

    return AppointmentResponseDto.fromEntity(appointment);
  }
}
