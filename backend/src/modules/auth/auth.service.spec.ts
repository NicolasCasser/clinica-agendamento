import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { SESSION_DURATION_MS } from '../../common/constants/security.constants';
import { UserRole } from '../../common/enums/user-role.enum';
import { SessionsService } from '../sessions/sessions.service';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { hashToken } from './utils/token-hash.util';

function createUser(overrides: Partial<User> = {}): User {
  const user = new User();

  user.id = '0190f000-0000-7000-8000-000000000001';
  user.name = 'Maria Silva';
  user.email = 'maria@clinica.example';
  user.passwordHash = 'hash';
  user.role = UserRole.Receptionist;
  user.isActive = true;
  user.mustChangePassword = false;
  user.failedLoginAttempts = 0;
  user.lockedUntil = null;
  user.version = 1;
  user.createdAt = new Date('2026-01-01T00:00:00.000Z');
  user.updatedAt = new Date('2026-01-01T00:00:00.000Z');

  return Object.assign(user, overrides);
}

describe('AuthService', () => {
  let usersService: jest.Mocked<UsersService>;
  let sessionsService: jest.Mocked<SessionsService>;
  let jwtService: jest.Mocked<JwtService>;
  let service: AuthService;

  beforeEach(() => {
    usersService = {
      findByEmailWithPassword: jest.fn(),
      verifyPassword: jest.fn(),
      registerFailedLogin: jest.fn(),
      registerSuccessfulLogin: jest.fn(),
      findById: jest.fn(),
      changePassword: jest.fn(),
    } as unknown as jest.Mocked<UsersService>;

    sessionsService = {
      create: jest.fn(),
      revoke: jest.fn(),
    } as unknown as jest.Mocked<SessionsService>;

    jwtService = {
      signAsync: jest.fn().mockResolvedValue('jwt-assinado'),
    } as unknown as jest.Mocked<JwtService>;

    service = new AuthService(usersService, sessionsService, jwtService);
  });

  it('autentica usuário ativo e cria sessão com hash do token', async () => {
    const user = createUser();
    usersService.findByEmailWithPassword.mockResolvedValue(user);
    usersService.verifyPassword.mockResolvedValue(true);

    const result = await service.login({
      email: '  MARIA@Clinica.Example ',
      password: 'senhaAtual123',
    });

    expect(usersService.findByEmailWithPassword).toHaveBeenCalledWith(
      'maria@clinica.example',
    );
    expect(usersService.registerSuccessfulLogin).toHaveBeenCalledWith(user);

    const signPayload = jwtService.signAsync.mock.calls[0][0];

    expect(signPayload.sub).toBe(user.id);
    expect(typeof signPayload.sid).toBe('string');

    const sessionInput = sessionsService.create.mock.calls[0][0];

    expect(sessionInput.id).toBe(signPayload.sid);
    expect(sessionInput.userId).toBe(user.id);
    expect(sessionInput.tokenHash).toBe(hashToken('jwt-assinado'));
    expect(sessionInput.expiresAt.getTime()).toBeGreaterThanOrEqual(
      Date.now() + SESSION_DURATION_MS - 5000,
    );
    expect(result.accessToken).toBe('jwt-assinado');
    expect(result.tokenType).toBe('Bearer');
    expect(result.expiresIn).toBe(SESSION_DURATION_MS / 1000);
    expect(result.user.id).toBe(user.id);
    expect(result.user.email).toBe(user.email);
    expect(result.user.role).toBe(user.role);
  });

  it('rejeita credenciais inexistentes', async () => {
    usersService.findByEmailWithPassword.mockResolvedValue(null);

    await expect(
      service.login({ email: 'nao@existe.example', password: 'qualquer' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(sessionsService.create).not.toHaveBeenCalled();
  });

  it('não autentica conta desativada', async () => {
    usersService.findByEmailWithPassword.mockResolvedValue(
      createUser({ isActive: false }),
    );

    await expect(
      service.login({
        email: 'maria@clinica.example',
        password: 'senhaAtual123',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(usersService.verifyPassword).not.toHaveBeenCalled();
    expect(sessionsService.create).not.toHaveBeenCalled();
  });

  it('não autentica conta bloqueada', async () => {
    usersService.findByEmailWithPassword.mockResolvedValue(
      createUser({ lockedUntil: new Date(Date.now() + 60_000) }),
    );

    await expect(
      service.login({
        email: 'maria@clinica.example',
        password: 'senhaAtual123',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(usersService.verifyPassword).not.toHaveBeenCalled();
  });

  it('registra falha quando a senha não confere', async () => {
    const user = createUser();
    usersService.findByEmailWithPassword.mockResolvedValue(user);
    usersService.verifyPassword.mockResolvedValue(false);

    await expect(
      service.login({
        email: 'maria@clinica.example',
        password: 'senhaErrada',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(usersService.registerFailedLogin).toHaveBeenCalledWith(user);
    expect(usersService.registerSuccessfulLogin).not.toHaveBeenCalled();
    expect(sessionsService.create).not.toHaveBeenCalled();
  });

  it('limpa bloqueio expirado antes de validar a senha', async () => {
    const user = createUser({
      failedLoginAttempts: 5,
      lockedUntil: new Date(Date.now() - 1000),
    });
    usersService.findByEmailWithPassword.mockResolvedValue(user);
    usersService.verifyPassword.mockResolvedValue(true);

    await service.login({
      email: 'maria@clinica.example',
      password: 'senhaAtual123',
    });

    expect(user.failedLoginAttempts).toBe(0);
    expect(user.lockedUntil).toBeNull();
  });

  it('encerra a sessão informada no logout', async () => {
    await service.logout('0190f000-0000-7000-8000-000000000002');

    expect(sessionsService.revoke).toHaveBeenCalledWith(
      '0190f000-0000-7000-8000-000000000002',
      expect.any(Date),
    );
  });
});
