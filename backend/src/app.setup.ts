import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

const API_PREFIX = 'api';
const SWAGGER_PATH = `${API_PREFIX}/docs`;

function resolveCorsOrigins(config: ConfigService): string[] {
  return config
    .getOrThrow<string>('CORS_ORIGIN')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('ConsultaFácil API')
    .setDescription('API de agendamento para clínicas.')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup(SWAGGER_PATH, app, document);
}

export function setupApplication(app: INestApplication): void {
  const config = app.get(ConfigService);

  app.setGlobalPrefix(API_PREFIX);
  app.enableCors({
    origin: resolveCorsOrigins(config),
    credentials: false,
  });
  app.enableShutdownHooks();

  setupSwagger(app);
}
