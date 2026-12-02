import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums/user-role.enum';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { CreateUserDto } from './dto/create-user.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { SetUserActiveDto } from './dto/set-user-active.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
@Roles(UserRole.Administrator)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @ApiOperation({ summary: 'Cria uma conta de usuário' })
  @ApiCreatedResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({ description: 'Dados de entrada inválidos.' })
  @ApiConflictResponse({ description: 'E-mail já cadastrado.' })
  @ApiForbiddenResponse({ description: 'Apenas administradores.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async create(@Body() input: CreateUserDto): Promise<UserResponseDto> {
    const user = await this.usersService.create(input);

    return UserResponseDto.fromEntity(user);
  }

  @Get()
  @ApiOperation({ summary: 'Lista as contas de usuário' })
  @ApiOkResponse({ type: UserResponseDto, isArray: true })
  @ApiForbiddenResponse({ description: 'Apenas administradores.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async findAll(): Promise<UserResponseDto[]> {
    const users = await this.usersService.findAll();

    return users.map((user) => UserResponseDto.fromEntity(user));
  }

  @Post(':id/reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Redefine a senha com uma senha temporária' })
  @ApiNoContentResponse({ description: 'Senha redefinida.' })
  @ApiBadRequestResponse({ description: 'Senha temporária inválida.' })
  @ApiNotFoundResponse({ description: 'Usuário não encontrado.' })
  @ApiForbiddenResponse({ description: 'Apenas administradores.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async resetPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: ResetPasswordDto,
  ): Promise<void> {
    await this.usersService.resetPassword(id, input.temporaryPassword);
  }

  @Patch(':id/active')
  @ApiOperation({ summary: 'Ativa ou desativa uma conta' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({ description: 'Dados de entrada inválidos.' })
  @ApiNotFoundResponse({ description: 'Usuário não encontrado.' })
  @ApiForbiddenResponse({ description: 'Apenas administradores.' })
  @ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
  async setActive(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: SetUserActiveDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<UserResponseDto> {
    const user = await this.usersService.setActive(
      id,
      input.isActive,
      actor.id,
    );

    return UserResponseDto.fromEntity(user);
  }
}
