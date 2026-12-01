import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator';
import { UserRole } from '../../../common/enums/user-role.enum';
import { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  let metadata: Record<string, unknown>;
  let guard: RolesGuard;
  let request: AuthenticatedRequest;

  function createContext(): ExecutionContext {
    return {
      getHandler: () => createContext,
      getClass: () => RolesGuard,
      switchToHttp: () => ({
        getRequest: <T>() => request as T,
        getResponse: <T>() => ({}) as T,
        getNext: <T>() => ({}) as T,
      }),
    } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    metadata = {};
    guard = new RolesGuard({
      getAllAndOverride: jest.fn((key: string) => metadata[key]),
    } as unknown as Reflector);
    request = {
      user: {
        id: '0190f000-0000-7000-8000-000000000001',
        name: 'Maria Silva',
        email: 'maria@clinica.example',
        role: UserRole.Receptionist,
        mustChangePassword: false,
        sessionId: '0190f000-0000-7000-8000-000000000002',
      },
    } as AuthenticatedRequest;
  });

  it('libera rota sem papéis exigidos', () => {
    expect(guard.canActivate(createContext())).toBe(true);
  });

  it('libera quando o papel do usuário está autorizado', () => {
    metadata[ROLES_KEY] = [UserRole.Administrator, UserRole.Receptionist];

    expect(guard.canActivate(createContext())).toBe(true);
  });

  it('bloqueia quando o papel do usuário não está autorizado', () => {
    metadata[ROLES_KEY] = [UserRole.Administrator];

    expect(() => guard.canActivate(createContext())).toThrow(
      ForbiddenException,
    );
  });

  it('bloqueia quando não há usuário autenticado', () => {
    metadata[ROLES_KEY] = [UserRole.Administrator];
    request.user = undefined;

    expect(() => guard.canActivate(createContext())).toThrow(
      ForbiddenException,
    );
  });
});
