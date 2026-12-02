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
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums/user-role.enum';
import { CreateProfessionalDto } from './dto/create-professional.dto';
import { ListProfessionalsQueryDto } from './dto/list-professionals-query.dto';
import { PaginatedProfessionalsDto } from './dto/paginated-professionals.dto';
import { ProfessionalResponseDto } from './dto/professional-response.dto';
import { SetProfessionalActiveDto } from './dto/set-professional-active.dto';
import { UpdateProfessionalDto } from './dto/update-professional.dto';
import { ProfessionalsService } from './professionals.service';

@ApiTags('professionals')
@ApiBearerAuth()
@Controller('professionals')
export class ProfessionalsController {
  constructor(private readonly professionalsService: ProfessionalsService) {}

  @Post()
  @Roles(UserRole.Administrator)
  @ApiOperation({ summary: 'Cadastra um profissional' })
  @ApiCreatedResponse({ type: ProfessionalResponseDto })
  @ApiBadRequestResponse({
    description: 'Conta inexistente ou com papel diferente de profissional.',
  })
  @ApiConflictResponse({ description: 'Conta já vinculada.' })
  @ApiForbiddenResponse({ description: 'Apenas administradores.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async create(
    @Body() input: CreateProfessionalDto,
  ): Promise<ProfessionalResponseDto> {
    const professional = await this.professionalsService.create(input);

    return ProfessionalResponseDto.fromEntity(professional);
  }

  @Get()
  @ApiOperation({ summary: 'Lista e pesquisa profissionais' })
  @ApiOkResponse({ type: PaginatedProfessionalsDto })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async findAll(
    @Query() query: ListProfessionalsQueryDto,
  ): Promise<PaginatedProfessionalsDto> {
    const result = await this.professionalsService.findAll(query);

    return {
      data: result.data.map((professional) =>
        ProfessionalResponseDto.fromEntity(professional),
      ),
      meta: result.meta,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consulta um profissional' })
  @ApiOkResponse({ type: ProfessionalResponseDto })
  @ApiNotFoundResponse({ description: 'Profissional não encontrado.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async findById(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ProfessionalResponseDto> {
    const professional = await this.professionalsService.findByIdOrFail(id);

    return ProfessionalResponseDto.fromEntity(professional);
  }

  @Patch(':id')
  @Roles(UserRole.Administrator)
  @ApiOperation({ summary: 'Atualiza os dados de um profissional' })
  @ApiOkResponse({ type: ProfessionalResponseDto })
  @ApiBadRequestResponse({ description: 'Dados de entrada inválidos.' })
  @ApiConflictResponse({ description: 'Versão desatualizada.' })
  @ApiForbiddenResponse({ description: 'Apenas administradores.' })
  @ApiNotFoundResponse({ description: 'Profissional não encontrado.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateProfessionalDto,
  ): Promise<ProfessionalResponseDto> {
    const professional = await this.professionalsService.update(id, input);

    return ProfessionalResponseDto.fromEntity(professional);
  }

  @Patch(':id/active')
  @Roles(UserRole.Administrator)
  @ApiOperation({ summary: 'Ativa ou desativa um profissional' })
  @ApiOkResponse({ type: ProfessionalResponseDto })
  @ApiBadRequestResponse({ description: 'Dados de entrada inválidos.' })
  @ApiConflictResponse({
    description:
      'Versão desatualizada ou existem agendamentos futuros agendados.',
  })
  @ApiForbiddenResponse({ description: 'Apenas administradores.' })
  @ApiNotFoundResponse({ description: 'Profissional não encontrado.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async setActive(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: SetProfessionalActiveDto,
  ): Promise<ProfessionalResponseDto> {
    const professional = await this.professionalsService.setActive(id, input);

    return ProfessionalResponseDto.fromEntity(professional);
  }
}
