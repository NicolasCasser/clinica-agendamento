import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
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
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AvailabilityService } from './availability.service';
import { AvailabilityBlockResponseDto } from './dto/availability-block-response.dto';
import { AvailabilityResponseDto } from './dto/availability-response.dto';
import { CreateAvailabilityBlockDto } from './dto/create-availability-block.dto';
import { CreateRecurringAvailabilityDto } from './dto/create-recurring-availability.dto';
import { DeleteAvailabilityQueryDto } from './dto/delete-availability-query.dto';
import { RecurringAvailabilityResponseDto } from './dto/recurring-availability-response.dto';
import { UpdateAvailabilityBlockDto } from './dto/update-availability-block.dto';
import { UpdateRecurringAvailabilityDto } from './dto/update-recurring-availability.dto';

@ApiTags('availability')
@ApiBearerAuth()
@Controller('professionals/:professionalId')
export class AvailabilityController {
  constructor(private readonly availabilityService: AvailabilityService) {}

  @Get('availability')
  @ApiOperation({
    summary: 'Consulta a disponibilidade recorrente e os bloqueios',
  })
  @ApiOkResponse({ type: AvailabilityResponseDto })
  @ApiForbiddenResponse({
    description: 'Profissional tentando acessar outro profissional.',
  })
  @ApiNotFoundResponse({ description: 'Profissional não encontrado.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async getAvailability(
    @Param('professionalId', ParseUUIDPipe) professionalId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AvailabilityResponseDto> {
    const result = await this.availabilityService.getAvailability(
      professionalId,
      user,
    );

    return {
      recurringAvailabilities: result.recurringAvailabilities.map(
        (availability) =>
          RecurringAvailabilityResponseDto.fromEntity(availability),
      ),
      blocks: result.blocks.map((block) =>
        AvailabilityBlockResponseDto.fromEntity(block),
      ),
    };
  }

  @Post('availability')
  @ApiOperation({ summary: 'Cria um período de disponibilidade recorrente' })
  @ApiCreatedResponse({ type: RecurringAvailabilityResponseDto })
  @ApiBadRequestResponse({
    description: 'Dia ou horários inválidos, ou fim anterior ao início.',
  })
  @ApiConflictResponse({
    description:
      'Período sobreposto ou alteração incompatível com agendamentos.',
  })
  @ApiForbiddenResponse({
    description: 'Recepcionista ou profissional de outro registro.',
  })
  @ApiNotFoundResponse({ description: 'Profissional não encontrado.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async createRecurring(
    @Param('professionalId', ParseUUIDPipe) professionalId: string,
    @Body() input: CreateRecurringAvailabilityDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<RecurringAvailabilityResponseDto> {
    const availability = await this.availabilityService.createRecurring(
      professionalId,
      input,
      user,
    );

    return RecurringAvailabilityResponseDto.fromEntity(availability);
  }

  @Patch('availability/:id')
  @ApiOperation({ summary: 'Atualiza um período de disponibilidade' })
  @ApiOkResponse({ type: RecurringAvailabilityResponseDto })
  @ApiBadRequestResponse({
    description: 'Dia ou horários inválidos, ou fim anterior ao início.',
  })
  @ApiConflictResponse({
    description:
      'Versão desatualizada, período sobreposto ou agendamentos afetados.',
  })
  @ApiForbiddenResponse({
    description: 'Recepcionista ou profissional de outro registro.',
  })
  @ApiNotFoundResponse({ description: 'Disponibilidade não encontrada.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async updateRecurring(
    @Param('professionalId', ParseUUIDPipe) professionalId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateRecurringAvailabilityDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<RecurringAvailabilityResponseDto> {
    const availability = await this.availabilityService.updateRecurring(
      professionalId,
      id,
      input,
      user,
    );

    return RecurringAvailabilityResponseDto.fromEntity(availability);
  }

  @Delete('availability/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove um período de disponibilidade' })
  @ApiNoContentResponse({ description: 'Disponibilidade removida.' })
  @ApiBadRequestResponse({ description: 'Versão inválida.' })
  @ApiConflictResponse({
    description: 'Versão desatualizada ou agendamentos afetados.',
  })
  @ApiForbiddenResponse({
    description: 'Recepcionista ou profissional de outro registro.',
  })
  @ApiNotFoundResponse({ description: 'Disponibilidade não encontrada.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async deleteRecurring(
    @Param('professionalId', ParseUUIDPipe) professionalId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: DeleteAvailabilityQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.availabilityService.deleteRecurring(
      professionalId,
      id,
      query.version,
      user,
    );
  }

  @Post('blocks')
  @ApiOperation({ summary: 'Cria um bloqueio pontual' })
  @ApiCreatedResponse({ type: AvailabilityBlockResponseDto })
  @ApiBadRequestResponse({
    description: 'Datas inválidas ou fim anterior ao início.',
  })
  @ApiConflictResponse({
    description:
      'Bloqueio sobreposto ou alteração incompatível com agendamentos.',
  })
  @ApiForbiddenResponse({
    description: 'Recepcionista ou profissional de outro registro.',
  })
  @ApiNotFoundResponse({ description: 'Profissional não encontrado.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async createBlock(
    @Param('professionalId', ParseUUIDPipe) professionalId: string,
    @Body() input: CreateAvailabilityBlockDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AvailabilityBlockResponseDto> {
    const block = await this.availabilityService.createBlock(
      professionalId,
      input,
      user,
    );

    return AvailabilityBlockResponseDto.fromEntity(block);
  }

  @Patch('blocks/:id')
  @ApiOperation({ summary: 'Atualiza um bloqueio pontual' })
  @ApiOkResponse({ type: AvailabilityBlockResponseDto })
  @ApiBadRequestResponse({
    description: 'Datas inválidas ou fim anterior ao início.',
  })
  @ApiConflictResponse({
    description:
      'Versão desatualizada, bloqueio sobreposto ou agendamentos afetados.',
  })
  @ApiForbiddenResponse({
    description: 'Recepcionista ou profissional de outro registro.',
  })
  @ApiNotFoundResponse({ description: 'Bloqueio não encontrado.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async updateBlock(
    @Param('professionalId', ParseUUIDPipe) professionalId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateAvailabilityBlockDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AvailabilityBlockResponseDto> {
    const block = await this.availabilityService.updateBlock(
      professionalId,
      id,
      input,
      user,
    );

    return AvailabilityBlockResponseDto.fromEntity(block);
  }

  @Delete('blocks/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove um bloqueio pontual' })
  @ApiNoContentResponse({ description: 'Bloqueio removido.' })
  @ApiBadRequestResponse({ description: 'Versão inválida.' })
  @ApiConflictResponse({ description: 'Versão desatualizada.' })
  @ApiForbiddenResponse({
    description: 'Recepcionista ou profissional de outro registro.',
  })
  @ApiNotFoundResponse({ description: 'Bloqueio não encontrado.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async deleteBlock(
    @Param('professionalId', ParseUUIDPipe) professionalId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: DeleteAvailabilityQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.availabilityService.deleteBlock(
      professionalId,
      id,
      query.version,
      user,
    );
  }
}
