import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  SESSION_DURATION_MS,
  SESSION_DURATION_SECONDS,
} from '../../common/constants/security.constants';
import { normalizeEmail } from '../../common/utils/normalize-email';
import { generateUuid } from '../../common/utils/uuid';
import { SessionsService } from '../sessions/sessions.service';
import { UserResponseDto } from '../users/dto/user-response.dto';
import { UsersService } from '../users/users.service';
import { ChangePasswordDto } from '../users/dto/change-password.dto';
import { LoginResponseDto } from './dto/login-response.dto';
import { LoginDto } from './dto/login.dto';
import { hashToken } from './utils/token-hash.util';

function invalidCredentials(): UnauthorizedException {
  return new UnauthorizedException('Credenciais inválidas.');
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly sessionsService: SessionsService,
    private readonly jwtService: JwtService,
  ) {}

  async login(input: LoginDto): Promise<LoginResponseDto> {
    const email = normalizeEmail(input.email);
    const user = await this.usersService.findByEmailWithPassword(email);

    if (!user) {
      throw invalidCredentials();
    }

    const now = new Date();

    if (user.lockedUntil && user.lockedUntil.getTime() > now.getTime()) {
      throw invalidCredentials();
    }

    if (!user.isActive) {
      throw invalidCredentials();
    }

    if (user.lockedUntil) {
      user.lockedUntil = null;
      user.failedLoginAttempts = 0;
    }

    const passwordMatches = await this.usersService.verifyPassword(
      user,
      input.password,
    );

    if (!passwordMatches) {
      await this.usersService.registerFailedLogin(user);
      throw invalidCredentials();
    }

    await this.usersService.registerSuccessfulLogin(user);

    const sessionId = generateUuid();
    const issuedAt = new Date();
    const token = await this.jwtService.signAsync({
      sub: user.id,
      sid: sessionId,
    });

    await this.sessionsService.create({
      id: sessionId,
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: new Date(issuedAt.getTime() + SESSION_DURATION_MS),
    });

    return {
      accessToken: token,
      tokenType: 'Bearer',
      expiresIn: SESSION_DURATION_SECONDS,
      user: UserResponseDto.fromEntity(user),
    };
  }

  async logout(sessionId: string): Promise<void> {
    await this.sessionsService.revoke(sessionId, new Date());
  }

  async getProfile(userId: string): Promise<UserResponseDto> {
    const user = await this.usersService.findById(userId);

    if (!user) {
      throw new UnauthorizedException('Sessão inválida ou expirada.');
    }

    return UserResponseDto.fromEntity(user);
  }

  async changePassword(
    userId: string,
    input: ChangePasswordDto,
  ): Promise<void> {
    await this.usersService.changePassword(userId, input);
  }
}
