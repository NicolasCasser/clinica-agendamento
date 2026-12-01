import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, In } from 'typeorm';
import { AppModule } from './../src/app.module';
import { setupApplication } from './../src/app.setup';
import { BCRYPT_SALT_ROUNDS } from './../src/common/constants/security.constants';
import { UserRole } from './../src/common/enums/user-role.enum';
import { User } from './../src/modules/users/entities/user.entity';
import { Session } from './../src/modules/sessions/entities/session.entity';
import { AuditLog } from './../src/modules/audit/entities/audit-log.entity';

const RUN_ID = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
const ADMIN_EMAIL = `admin.e2e.${RUN_ID}@clinica.example`;
const RECEPTIONIST_EMAIL = `recep.e2e.${RUN_ID}@clinica.example`;

const ADMIN_PASSWORD = 'AdminE2e123';
const RECEPTIONIST_PASSWORD = 'RecepE2e123';
const NEW_PASSWORD = 'NovaE2e123';

interface LoginBody {
  tokenType: string;
  accessToken: string;
}

interface UserBody {
  id: string;
  mustChangePassword: boolean;
}

describe('Autenticação e autorização (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let adminToken: string;
  let receptionistId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupApplication(app);
    await app.init();

    dataSource = app.get(DataSource);

    const repository = dataSource.getRepository(User);

    await repository.save(
      repository.create({
        name: 'Admin E2E',
        email: ADMIN_EMAIL,
        passwordHash: await bcrypt.hash(ADMIN_PASSWORD, BCRYPT_SALT_ROUNDS),
        role: UserRole.Administrator,
        isActive: true,
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
      }),
    );
  });

  afterAll(async () => {
    const users = await dataSource.getRepository(User).find({
      where: { email: In([ADMIN_EMAIL, RECEPTIONIST_EMAIL]) },
      select: { id: true },
    });
    const userIds = users.map((user) => user.id);

    if (userIds.length > 0) {
      await dataSource.getRepository(AuditLog).delete({ userId: In(userIds) });
      await dataSource
        .getRepository(AuditLog)
        .delete({ affectedRecordId: In(userIds) });
      await dataSource.getRepository(Session).delete({ userId: In(userIds) });
      await dataSource.getRepository(User).delete({ id: In(userIds) });
    }

    await app.close();
  });

  it('autentica o administrador e libera rotas protegidas', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD })
      .expect(200)
      .expect('Content-Type', /json/);

    const loginBody = login.body as LoginBody;

    expect(loginBody.tokenType).toBe('Bearer');
    expect(loginBody.accessToken).toEqual(expect.any(String));
    adminToken = loginBody.accessToken;

    await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });

  it('rejeita rota protegida sem token', () => {
    return request(app.getHttpServer()).get('/api/users').expect(401);
  });

  it('cria conta, exige troca de senha e aplica papéis', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Recepção E2E',
        email: RECEPTIONIST_EMAIL,
        password: RECEPTIONIST_PASSWORD,
        role: UserRole.Receptionist,
      })
      .expect(201);

    const createdBody = created.body as UserBody;

    expect(createdBody.mustChangePassword).toBe(true);
    receptionistId = createdBody.id;

    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: RECEPTIONIST_EMAIL, password: RECEPTIONIST_PASSWORD })
      .expect(200);

    const receptionistToken = (login.body as LoginBody).accessToken;

    await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({
        currentPassword: RECEPTIONIST_PASSWORD,
        newPassword: NEW_PASSWORD,
      })
      .expect(204);

    const profile = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .expect(200);

    expect((profile.body as UserBody).mustChangePassword).toBe(false);

    await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .expect(204);

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .expect(401);
  });

  it('desativa conta e revoga as sessões existentes', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: RECEPTIONIST_EMAIL, password: NEW_PASSWORD })
      .expect(200);

    const receptionistToken = (login.body as LoginBody).accessToken;

    await request(app.getHttpServer())
      .patch(`/api/users/${receptionistId}/active`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false })
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: RECEPTIONIST_EMAIL, password: NEW_PASSWORD })
      .expect(401);
  });

  it('bloqueia a conta após cinco falhas de login', async () => {
    await request(app.getHttpServer())
      .patch(`/api/users/${receptionistId}/active`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: true })
      .expect(200);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: RECEPTIONIST_EMAIL, password: 'SenhaIncorreta123' })
        .expect(401);
    }

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: RECEPTIONIST_EMAIL, password: NEW_PASSWORD })
      .expect(401);
  });
});
