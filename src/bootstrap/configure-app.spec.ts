import {
  Body,
  Controller,
  Get,
  type INestApplication,
  type MiddlewareConsumer,
  Module,
  type NestModule,
  Post,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsString, MinLength } from 'class-validator';
import { LoggerModule } from 'nestjs-pino';
import request from 'supertest';
import { QueryFailedError } from 'typeorm';
import { AppConfigService } from '../config/app-config.service';
import { CLOCK } from '../shared/domain/clock';
import { LoggingInterceptor } from '../shared/presentation/interceptors/logging.interceptor';
import { CorrelationIdMiddleware } from '../shared/presentation/middleware/correlation-id.middleware';
import { FixedClock } from '../shared/testing/fixed-clock';
import { configureApp } from './configure-app';

class DummyCreateDto {
  @IsString()
  @MinLength(2)
  name!: string;
}

@Controller('dummy')
class DummyController {
  @Get()
  ok(): { ok: boolean } {
    return { ok: true };
  }

  @Post()
  create(@Body() dto: DummyCreateDto): { created: string } {
    return { created: dto.name };
  }

  @Get('db-unique-error')
  dbUniqueError(): never {
    const driverErr = Object.assign(new Error('duplicate key'), {
      code: '23505',
      constraint: 'uq_dummy_name',
    });
    throw new QueryFailedError('INSERT INTO x', [], driverErr);
  }
}

async function createMinimalTestApp(swaggerEnabled = true): Promise<INestApplication> {
  @Module({
    imports: [
      LoggerModule.forRoot({
        pinoHttp: { level: 'silent' },
      }),
    ],
    controllers: [DummyController],
    providers: [
      LoggingInterceptor,
      {
        provide: CLOCK,
        useValue: new FixedClock('2026-01-15T12:00:00.000Z'),
      },
      {
        provide: AppConfigService,
        useValue: {
          corsOrigins: ['http://localhost:5173'],
          swaggerEnabled,
        },
      },
    ],
  })
  class MinimalTestModule implements NestModule {
    configure(consumer: MiddlewareConsumer): void {
      consumer.apply(CorrelationIdMiddleware).forRoutes('*');
    }
  }

  const moduleRef = await Test.createTestingModule({
    imports: [MinimalTestModule],
  }).compile();

  const app = moduleRef.createNestApplication();
  await configureApp(app);
  await app.init();
  return app;
}

describe('configureApp', () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    if (app) {
      await app.close();
      app = undefined;
    }
  });

  it('[SH-APP-01] should mount global prefix /api/v1 and apply Helmet security headers', async () => {
    app = await createMinimalTestApp(true);

    const res = await request(app.getHttpServer()).get('/api/v1/dummy').expect(200);

    expect(res.body).toEqual({ ok: true });
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('[SH-APP-02] should preserve valid incoming x-correlation-id header in the response', async () => {
    app = await createMinimalTestApp(true);

    const res = await request(app.getHttpServer())
      .get('/api/v1/dummy')
      .set('x-correlation-id', 'test-correlation-1')
      .expect(200);

    expect(res.headers['x-correlation-id']).toBe('test-correlation-1');
  });

  it('[SH-APP-03] should return 404 with standard ErrorResponseBody envelope on unknown route', async () => {
    app = await createMinimalTestApp(true);

    const res = await request(app.getHttpServer()).get('/api/v1/no-existe').expect(404);

    expect(res.body).toEqual(
      expect.objectContaining({
        statusCode: 404,
        error: 'Not Found',
        code: 'NOT_FOUND',
        timestamp: '2026-01-15T12:00:00.000Z',
        path: '/api/v1/no-existe',
        correlationId: expect.any(String),
      }),
    );
  });

  it('[SH-APP-04] should return 400 VALIDATION_FAILED when payload contains non-whitelisted property', async () => {
    app = await createMinimalTestApp(true);

    const res = await request(app.getHttpServer())
      .post('/api/v1/dummy')
      .send({ name: 'BMX', extraField: true })
      .expect(400);

    expect(res.body).toEqual(
      expect.objectContaining({
        statusCode: 400,
        code: 'VALIDATION_FAILED',
        details: expect.arrayContaining([expect.objectContaining({ field: 'extraField' })]),
      }),
    );
  });

  it('[SH-APP-05] should evaluate TypeOrmExceptionFilter before GlobalExceptionFilter on QueryFailedError 23505', async () => {
    app = await createMinimalTestApp(true);

    const res = await request(app.getHttpServer())
      .get('/api/v1/dummy/db-unique-error')
      .expect(409);

    expect(res.body).toEqual(
      expect.objectContaining({
        statusCode: 409,
        code: 'UNIQUE_VIOLATION',
        details: { constraint: 'uq_dummy_name' },
      }),
    );
  });

  it('[SH-APP-06] should NOT expose /api/docs-json when SWAGGER_ENABLED=false', async () => {
    app = await createMinimalTestApp(false);

    await request(app.getHttpServer()).get('/api/docs-json').expect(404);
  });
});
