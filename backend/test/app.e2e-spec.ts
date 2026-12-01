import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { setupApplication } from './../src/app.setup';

describe('Aplicação (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health responde 200', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect('Content-Type', /json/)
      .expect(/"status":"ok"/)
      .expect(/"database":"up"/);
  });

  it('GET /api/docs-json expõe a documentação OpenAPI', () => {
    return request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200)
      .expect(/"openapi"/)
      .expect(/"ConsultaFácil API"/);
  });

  it('GET / retorna 404 no envelope padrão', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(404)
      .expect('Content-Type', /json/)
      .expect(/"statusCode":404/)
      .expect(/"path":"\/"/);
  });
});
