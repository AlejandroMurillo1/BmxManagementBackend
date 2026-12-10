import { ConfigService } from '@nestjs/config';
import { AppConfigService } from './app-config.service';
import type { Env } from './env.schema';

function createConfigServiceMock(overrides: Partial<Env> = {}): ConfigService<Env, true> {
  const values: Env = {
    NODE_ENV: 'development',
    PORT: 3000,
    DATABASE_HOST: 'localhost',
    DATABASE_PORT: 5432,
    DATABASE_USER: 'bmx_dev',
    DATABASE_PASSWORD: 'bmx_dev_password',
    DATABASE_NAME: 'bmx_racing_dev',
    DATABASE_LOGGING: true,
    JWT_SECRET: 'access-secret-key-with-at-least-32-chars',
    JWT_REFRESH_SECRET: 'refresh-secret-key-with-at-least-32-chars',
    JWT_ACCESS_TTL_SECONDS: 900,
    JWT_REFRESH_TTL_SECONDS: 604800,
    COOKIE_SECURE: false,
    CORS_ORIGINS: ['http://localhost:5173'],
    THROTTLE_TTL_MS: 60000,
    THROTTLE_LIMIT: 100,
    AUTH_THROTTLE_LIMIT: 5,
    LOG_LEVEL: 'info',
    INVITATION_TTL_DAYS: 7,
    SWAGGER_ENABLED: true,
    ...overrides,
  };

  return {
    get: jest.fn((key: keyof Env) => values[key]),
    getOrThrow: jest.fn((key: keyof Env) => values[key]),
  } as unknown as ConfigService<Env, true>;
}

describe('AppConfigService', () => {
  it('[CFG-SVC-01] should expose strongly typed configuration getters', () => {
    const service = new AppConfigService(createConfigServiceMock());

    expect(service.nodeEnv).toBe('development');
    expect(service.isProduction).toBe(false);
    expect(service.port).toBe(3000);
    expect(service.database).toEqual({
      host: 'localhost',
      port: 5432,
      username: 'bmx_dev',
      password: 'bmx_dev_password',
      database: 'bmx_racing_dev',
      logging: true,
    });
    expect(service.jwt).toEqual({
      accessSecret: 'access-secret-key-with-at-least-32-chars',
      refreshSecret: 'refresh-secret-key-with-at-least-32-chars',
      accessTtlSeconds: 900,
      refreshTtlSeconds: 604800,
    });
    expect(service.cookieSecure).toBe(false);
    expect(service.corsOrigins).toEqual(['http://localhost:5173']);
    expect(service.throttle).toEqual({
      ttlMs: 60000,
      limit: 100,
      authLimit: 5,
    });
    expect(service.logLevel).toBe('info');
    expect(service.invitationTtlDays).toBe(7);
    expect(service.swaggerEnabled).toBe(true);
  });

  it('[CFG-SVC-02] should report isProduction=true when NODE_ENV=production', () => {
    const service = new AppConfigService(
      createConfigServiceMock({ NODE_ENV: 'production', COOKIE_SECURE: true }),
    );

    expect(service.nodeEnv).toBe('production');
    expect(service.isProduction).toBe(true);
    expect(service.cookieSecure).toBe(true);
  });
});
