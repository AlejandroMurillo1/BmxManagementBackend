import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../utils/create-test-app';

describe('App Bootstrap & Cross-Cutting Pipeline (E2E)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const ctx = await createTestApp();
    app = ctx.app;
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('[E2E-APP-01] should return 200 on GET /api/v1/health with database up and x-correlation-id header', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);

    expect(res.body).toEqual({
      status: 'ok',
      database: 'up',
    });
    expect(res.headers['x-correlation-id']).toEqual(expect.any(String));
    expect((res.headers['x-correlation-id'] as string).length).toBeGreaterThanOrEqual(8);
  });

  it('[E2E-APP-02] should serve OpenAPI document at GET /api/docs-json with Holeshot title', async () => {
    const res = await request(app.getHttpServer()).get('/api/docs-json').expect(200);

    expect(res.body.info).toEqual(
      expect.objectContaining({
        title: 'Holeshot BMX Racing API',
        version: '1.0.0',
      }),
    );
  });

  it('[E2E-APP-03] should return 404 with standard ErrorResponseBody envelope on unknown endpoint', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/unknown').expect(404);

    expect(res.body).toEqual(
      expect.objectContaining({
        statusCode: 404,
        error: 'Not Found',
        code: 'NOT_FOUND',
        message: expect.any(String),
        correlationId: expect.any(String),
        timestamp: expect.any(String),
        path: '/api/v1/unknown',
      }),
    );
  });

  it('[E2E-APP-04] should attach Helmet security headers on HTTP responses', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
