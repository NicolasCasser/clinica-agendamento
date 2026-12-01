import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { SESSION_INACTIVITY_MS } from '../../../common/constants/security.constants';
import { ALLOW_PASSWORD_CHANGE_REQUIRED_KEY } from '../../../common/decorators/allow-password-change-required.decorator';
import { IS_PUBLIC_KEY } from '../../../common/decorators/public.decorator';
import { UserRole } from '../../../common/enums/user-role.enum';
import { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { Session } from '../../sessions/entities/session.entity';
import { SessionsService } from '../../sessions/sessions.service';
import { User } from '../../users/entities/user.entity';
import { UsersService } from '../../users/users.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { hashToken } from '../utils/token-hash.util';

const TOKEN = 'jwt-assinado';
const USER_ID = '0190f000-0000-7000-8000-000000000001';
const SESSION_ID = '0190f000-0000-7000-8000-000000000002';

function createSession(overrides: Partial<Session> = {}): Session {
  const now = new Date();
  const session = new Session();

  session.id = SESSION_ID;
  session.userId = USER_ID;
  session.tokenHash = hashToken(TOKEN);
  session.createdAt = now;
  session.lastActivityAt = now;
  session.expiresAt = new Date(now.getTime() + 60 * 60 * 1000);
  session.revokedAt = null;

  return Object.assign(session, overrides);
}

function createUser(overrides: Partial<User> = {}): User {
  const user = new User();

  user.id = USER_ID;
  user.name = 'Maria Silva';
  user.email = 'maria@clinica.example';
  user.role = UserRole.Receptionist;
  user.isActive = true;
  user.mustChangePassword = false;

  return Object.assign(user, overrides);
}

describe('JwtAuthGuard', () => {
  let metadata: Record<string, unknown>;
  let reflector: Reflector;
  let jwtService: jest.Mocked<JwtService>;
  let configService: ConfigService;
  let sessionsService: jest.Mocked<SessionsService>;
  let usersService: jest.Mocked<UsersService>;
  let guard: JwtAuthGuard;
  let request: AuthenticatedRequest;

  function createContext(): ExecutionContext {
    return {
      getHandler: () => createContext,
      getClass: () => JwtAuthGuard,
      switchToHttp: () => ({
        getRequest: <T>() => request as T,
        getResponse: <T>() => ({}) as T,
        getNext: <T>() => ({}) as T,
      }),
    } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    metadata = {};
    reflector = {
      getAllAndOverride: jest.fn((key: string) => metadata[key]),
    } as unknown as Reflector;

    jwtService = {
      verifyAsync: jest.fn(),
    } as unknown as jest.Mocked<JwtService>;

    configService = {
      getOrThrow: jest.fn((key: string) => key),
    } as unknown as ConfigService;

    sessionsService = {
      findByIdWithTokenHash: jest.fn(),
      touch: jest.fn(),
      revoke: jest.fn(),
      revokeAllForUser: jest.fn(),
    } as unknown as jest.Mocked<SessionsService>;

    usersService = {
      findById: jest.fn(),
    } as unknown as jest.Mocked<UsersService>;

    guard = new JwtAuthGuard(
      reflector,
      jwtService,
      configService,
      sessionsService,
      usersService,
    );

    request = {
      headers: { authorization: `Bearer ${TOKEN}` },
    } as AuthenticatedRequest;
  });

  function actValidSession(): void {
    jwtService.verifyAsync.mockResolvedValue({
      sub: USER_ID,
      sid: SESSION_ID,
    });
    sessionsService.findByIdWithTokenHash.mockResolvedValue(createSession());
    usersService.findById.mockResolvedValue(createUser());
  }

  it('libera rota pública sem token', async () => {
    metadata[IS_PUBLIC_KEY] = true;
    request.headers.authorization = undefined;

    await expect(guard.canActivate(createContext())).resolves.toBe(true);
    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it('rejeita requisição sem token', async () => {
    request.headers.authorization = undefined;

    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejeita token inválido', async () => {
    jwtService.verifyAsync.mockRejectedValue(new Error('invalid'));

    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejeita sessão revogada', async () => {
    actValidSession();
    sessionsService.findByIdWithTokenHash.mockResolvedValue(
      createSession({ revokedAt: new Date() }),
    );

    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejeita sessão expirada', async () => {
    actValidSession();
    sessionsService.findByIdWithTokenHash.mockResolvedValue(
      createSession({ expiresAt: new Date(Date.now() - 1000) }),
    );

    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejeita token que não corresponde ao hash da sessão', async () => {
    actValidSession();
    sessionsService.findByIdWithTokenHash.mockResolvedValue(
      createSession({ tokenHash: hashToken('outro-token') }),
    );

    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('revoga sessão inativa há mais de 30 minutos', async () => {
    actValidSession();
    sessionsService.findByIdWithTokenHash.mockResolvedValue(
      createSession({
        lastActivityAt: new Date(Date.now() - SESSION_INACTIVITY_MS - 1000),
      }),
    );

    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(sessionsService.revoke).toHaveBeenCalledWith(
      SESSION_ID,
      expect.any(Date),
    );
  });

  it('rejeita usuário desativado e revoga suas sessões', async () => {
    actValidSession();
    usersService.findById.mockResolvedValue(createUser({ isActive: false }));

    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(sessionsService.revokeAllForUser).toHaveBeenCalledWith(
      USER_ID,
      expect.any(Date),
    );
  });

  it('autentica sessão válida e atualiza a atividade', async () => {
    actValidSession();

    await expect(guard.canActivate(createContext())).resolves.toBe(true);
    expect(sessionsService.touch).toHaveBeenCalledWith(
      SESSION_ID,
      expect.any(Date),
    );
    expect(request.user).toEqual(
      expect.objectContaining({
        id: USER_ID,
        sessionId: SESSION_ID,
        role: UserRole.Receptionist,
      }),
    );
  });

  it('bloqueia demais rotas quando a troca de senha é obrigatória', async () => {
    actValidSession();
    usersService.findById.mockResolvedValue(
      createUser({ mustChangePassword: true }),
    );

    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('permite rotas marcadas como permitidas durante a troca de senha', async () => {
    actValidSession();
    usersService.findById.mockResolvedValue(
      createUser({ mustChangePassword: true }),
    );
    metadata[ALLOW_PASSWORD_CHANGE_REQUIRED_KEY] = true;

    await expect(guard.canActivate(createContext())).resolves.toBe(true);
  });
});
