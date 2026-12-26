import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../../src/bootstrap/configure-app';

describe('IAM Auth Endpoint Throttling (E2E)', () => {
  let app: INestApplication;
  const previousAuthLimit = process.env.AUTH_THROTTLE_LIMIT;

  beforeAll(async () => {
    process.env.AUTH_THROTTLE_LIMIT = '3';
    const { AppModule } = await import('../../../src/app.module.js');
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    if (previousAuthLimit === undefined) {
      delete process.env.AUTH_THROTTLE_LIMIT;
    } else {
      process.env.AUTH_THROTTLE_LIMIT = previousAuthLimit;
    }
    if (app) {
      await app.close();
    }
  });

  it('[E2E-THR-01] [E2E-THR-02] should block 4th consecutive login attempt with 429 TOO_MANY_REQUESTS while keeping GET /health 200', async () => {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'throttle@bmx.co', password: 'WrongPassword123!' })
        .expect(401);
    }

    const fourth = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'throttle@bmx.co', password: 'WrongPassword123!' })
      .expect(429);

    expect(fourth.body.code).toBe('TOO_MANY_REQUESTS');

    await request(app.getHttpServer()).get('/api/v1/health').expect(200);
  });
});
