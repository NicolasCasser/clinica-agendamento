import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import {
  JWT_ALGORITHM,
  SESSION_INACTIVITY_MS,
} from '../../../common/constants/security.constants';
import { ALLOW_PASSWORD_CHANGE_REQUIRED_KEY } from '../../../common/decorators/allow-password-change-required.decorator';
import { IS_PUBLIC_KEY } from '../../../common/decorators/public.decorator';
import { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { SessionsService } from '../../sessions/sessions.service';
import { UsersService } from '../../users/users.service';
import type { AuthTokenPayload } from '../interfaces/auth-token-payload.interface';
import { hashesMatch, hashToken } from '../utils/token-hash.util';

function invalidSession(): UnauthorizedException {
  return new UnauthorizedException('Sessão inválida ou expirada.');
}

function extractBearerToken(request: AuthenticatedRequest): string | null {
  const authorization = request.headers.authorization;

  if (!authorization) {
    return null;
  }

  const [scheme, token] = authorization.split(' ');

  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    return null;
  }

  return token;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly sessionsService: SessionsService,
    private readonly usersService: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(request);

    if (!token) {
      throw invalidSession();
    }

    let payload: AuthTokenPayload;

    try {
      payload = await this.jwtService.verifyAsync<AuthTokenPayload>(token, {
        algorithms: [JWT_ALGORITHM],
        issuer: this.configService.getOrThrow<string>('JWT_ISSUER'),
        audience: this.configService.getOrThrow<string>('JWT_AUDIENCE'),
      });
    } catch {
      throw invalidSession();
    }

    if (!payload.sub || !payload.sid) {
      throw invalidSession();
    }

    const session = await this.sessionsService.findByIdWithTokenHash(
      payload.sid,
    );
    const now = new Date();

    if (!session || session.userId !== payload.sub) {
      throw invalidSession();
    }

    if (session.revokedAt !== null) {
      throw invalidSession();
    }

    if (session.expiresAt.getTime() <= now.getTime()) {
      throw invalidSession();
    }

    if (!hashesMatch(hashToken(token), session.tokenHash)) {
      throw invalidSession();
    }

    if (
      now.getTime() - session.lastActivityAt.getTime() >
      SESSION_INACTIVITY_MS
    ) {
      await this.sessionsService.revoke(session.id, now);
      throw invalidSession();
    }

    const user = await this.usersService.findById(session.userId);

    if (!user || !user.isActive) {
      await this.sessionsService.revokeAllForUser(session.userId, now);
      throw invalidSession();
    }

    await this.sessionsService.touch(session.id, now);

    const allowsPasswordChangeRequired =
      this.reflector.getAllAndOverride<boolean>(
        ALLOW_PASSWORD_CHANGE_REQUIRED_KEY,
        [context.getHandler(), context.getClass()],
      ) === true;

    if (user.mustChangePassword && !allowsPasswordChangeRequired) {
      throw new ForbiddenException(
        'É necessário alterar a senha antes de continuar.',
      );
    }

    request.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
      sessionId: session.id,
    };

    return true;
  }
}
