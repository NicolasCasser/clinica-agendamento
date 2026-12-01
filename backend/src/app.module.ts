import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { getEnvironment } from './config/configuration';
import { validateEnvironment } from './config/env.validation';
import { createTypeOrmModuleOptions } from './database/typeorm.options';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: '.env',
      validate: validateEnvironment,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        createTypeOrmModuleOptions(getEnvironment(config)),
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
