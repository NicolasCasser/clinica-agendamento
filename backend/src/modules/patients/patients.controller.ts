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
import { CreatePatientDto } from './dto/create-patient.dto';
import { ListPatientsQueryDto } from './dto/list-patients-query.dto';
import { PaginatedPatientsDto } from './dto/paginated-patients.dto';
import { PatientCreationResponseDto } from './dto/patient-creation-response.dto';
import { PatientResponseDto } from './dto/patient-response.dto';
import { SetPatientActiveDto } from './dto/set-patient-active.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';
import { PatientsService } from './patients.service';

@ApiTags('patients')
@ApiBearerAuth()
@Controller('patients')
export class PatientsController {
  constructor(private readonly patientsService: PatientsService) {}

  @Post()
  @Roles(UserRole.Administrator, UserRole.Receptionist)
  @ApiOperation({ summary: 'Cadastra um paciente' })
  @ApiCreatedResponse({ type: PatientCreationResponseDto })
  @ApiBadRequestResponse({
    description: 'Nome, telefone ou e-mail inválidos.',
  })
  @ApiForbiddenResponse({
    description: 'Apenas administradores e recepcionistas.',
  })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async create(
    @Body() input: CreatePatientDto,
  ): Promise<PatientCreationResponseDto> {
    const result = await this.patientsService.create(input);

    return {
      patient: PatientResponseDto.fromEntity(result.patient),
      duplicatePhoneWarning: result.duplicatePhoneWarning,
    };
  }

  @Get()
  @Roles(UserRole.Administrator, UserRole.Receptionist)
  @ApiOperation({ summary: 'Lista e pesquisa pacientes' })
  @ApiOkResponse({ type: PaginatedPatientsDto })
  @ApiForbiddenResponse({
    description: 'Profissionais não acessam o diretório geral.',
  })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async findAll(
    @Query() query: ListPatientsQueryDto,
  ): Promise<PaginatedPatientsDto> {
    const result = await this.patientsService.findAll(query);

    return {
      data: result.data.map((patient) =>
        PatientResponseDto.fromEntity(patient),
      ),
      meta: result.meta,
    };
  }

  @Get(':id')
  @ApiOperation({
    summary:
      'Consulta um paciente; profissionais só acessam pacientes vinculados a agendamentos seus',
  })
  @ApiOkResponse({ type: PatientResponseDto })
  @ApiForbiddenResponse({
    description: 'Profissional sem vínculo com o paciente.',
  })
  @ApiNotFoundResponse({ description: 'Paciente não encontrado.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async findById(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PatientResponseDto> {
    const patient = await this.patientsService.findByIdForUser(id, user);

    return PatientResponseDto.fromEntity(patient);
  }

  @Patch(':id')
  @Roles(UserRole.Administrator, UserRole.Receptionist)
  @ApiOperation({ summary: 'Atualiza os dados de um paciente' })
  @ApiOkResponse({ type: PatientResponseDto })
  @ApiBadRequestResponse({ description: 'Dados de entrada inválidos.' })
  @ApiConflictResponse({ description: 'Versão desatualizada.' })
  @ApiForbiddenResponse({
    description: 'Apenas administradores e recepcionistas.',
  })
  @ApiNotFoundResponse({ description: 'Paciente não encontrado.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdatePatientDto,
  ): Promise<PatientResponseDto> {
    const patient = await this.patientsService.update(id, input);

    return PatientResponseDto.fromEntity(patient);
  }

  @Patch(':id/active')
  @Roles(UserRole.Administrator, UserRole.Receptionist)
  @ApiOperation({ summary: 'Ativa ou inativa um paciente' })
  @ApiOkResponse({ type: PatientResponseDto })
  @ApiBadRequestResponse({ description: 'Dados de entrada inválidos.' })
  @ApiConflictResponse({
    description:
      'Versão desatualizada ou existem agendamentos futuros agendados.',
  })
  @ApiForbiddenResponse({
    description: 'Apenas administradores e recepcionistas.',
  })
  @ApiNotFoundResponse({ description: 'Paciente não encontrado.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async setActive(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: SetPatientActiveDto,
  ): Promise<PatientResponseDto> {
    const patient = await this.patientsService.setActive(id, input);

    return PatientResponseDto.fromEntity(patient);
  }
}
