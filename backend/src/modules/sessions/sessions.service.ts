import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, Repository } from 'typeorm';
import { Session } from './entities/session.entity';

export interface CreateSessionInput {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
}

@Injectable()
export class SessionsService {
  constructor(
    @InjectRepository(Session)
    private readonly repository: Repository<Session>,
  ) {}

  async create(input: CreateSessionInput): Promise<Session> {
    const session = this.repository.create({
      id: input.id,
      userId: input.userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      revokedAt: null,
    });

    return this.repository.save(session);
  }

  findByIdWithTokenHash(id: string): Promise<Session | null> {
    return this.repository.findOne({
      where: { id },
      select: {
        id: true,
        userId: true,
        tokenHash: true,
        createdAt: true,
        lastActivityAt: true,
        expiresAt: true,
        revokedAt: true,
      },
    });
  }

  async touch(id: string, at: Date): Promise<void> {
    await this.repository.update({ id }, { lastActivityAt: at });
  }

  async revoke(id: string, at: Date, manager?: EntityManager): Promise<void> {
    const repository = manager
      ? manager.getRepository(Session)
      : this.repository;

    await repository.update({ id, revokedAt: IsNull() }, { revokedAt: at });
  }

  async revokeAllForUser(
    userId: string,
    at: Date,
    manager?: EntityManager,
  ): Promise<void> {
    const repository = manager
      ? manager.getRepository(Session)
      : this.repository;

    await repository.update({ userId, revokedAt: IsNull() }, { revokedAt: at });
  }
}
