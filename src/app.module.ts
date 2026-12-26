import { type MiddlewareConsumer, Module, type NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Request } from 'express';
import { LoggerModule } from 'nestjs-pino';
import { AppConfigService } from './config/app-config.service';
import { AppConfigModule } from './config/config.module';
import { parseEnv } from './config/env.schema';
import { buildTypeOrmOptions } from './database/typeorm-options.factory';
import { AnalyticsModule } from './modules/analytics';
import { EquipmentModule } from './modules/equipment';
import { IamModule } from './modules/iam';
import { PhysicalModule } from './modules/physical';
import { TimeTrialsModule } from './modules/timetrials';
import { TrainingModule } from './modules/training';
import { HealthModule } from './shared/health/health.module';
import { SharedInfrastructureModule } from './shared/infrastructure/shared-infrastructure.module';
import {
  CORRELATION_ID_HEADER,
  resolveCorrelationId,
} from './shared/presentation/correlation/correlation-id';
import { LoggingInterceptor } from './shared/presentation/interceptors/logging.interceptor';
import { CorrelationIdMiddleware } from './shared/presentation/middleware/correlation-id.middleware';
import { shouldSkipAuthThrottle } from './shared/presentation/throttling/auth-throttle';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: parseEnv,
      envFilePath: process.env.NODE_ENV === 'test' ? '.env.test' : '.env',
    }),
    AppConfigModule,
    LoggerModule.forRootAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        pinoHttp: {
          level: config.logLevel,
          genReqId: (req, res) => {
            const id = resolveCorrelationId(req.headers[CORRELATION_ID_HEADER]);
            (req as unknown as Request).correlationId = id;
            res.setHeader(CORRELATION_ID_HEADER, id);
            return id;
          },
          redact: [
            'req.headers.authorization',
            'req.headers.cookie',
            'req.body.password',
            'res.headers["set-cookie"]',
          ],
          ...(config.nodeEnv === 'development'
            ? {
                transport: {
                  target: 'pino-pretty',
                  options: { singleLine: true, colorize: true },
                },
              }
            : {}),
        },
      }),
    }),
    TypeOrmModule.forRootAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => buildTypeOrmOptions(config),
    }),
    EventEmitterModule.forRoot({
      wildcard: false,
      delimiter: '.',
    }),
    ThrottlerModule.forRootAsync({
      inject: [AppConfigService, Reflector],
      useFactory: (config: AppConfigService, reflector: Reflector) => ({
        throttlers: [
          {
            name: 'default',
            ttl: config.throttle.ttlMs,
            limit: config.throttle.limit,
          },
          {
            name: 'auth',
            ttl: config.throttle.ttlMs,
            limit: config.throttle.authLimit,
            skipIf: (ctx) => shouldSkipAuthThrottle(ctx, reflector),
          },
        ],
      }),
    }),
    SharedInfrastructureModule,
    HealthModule,
    IamModule,
    EquipmentModule,
    TrainingModule,
    TimeTrialsModule,
    PhysicalModule,
    AnalyticsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    LoggingInterceptor,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationIdMiddleware).forRoutes('*');
  }
}
