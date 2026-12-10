import { parseEnv } from './env.schema';

const validBaseEnv: Record<string, unknown> = {
  DATABASE_HOST: 'localhost',
  DATABASE_USER: 'bmx_dev',
  DATABASE_PASSWORD: 'bmx_dev_password',
  DATABASE_NAME: 'bmx_racing_dev',
  JWT_SECRET: 'access-secret-key-with-at-least-32-chars',
  JWT_REFRESH_SECRET: 'refresh-secret-key-with-at-least-32-chars',
};

describe('parseEnv', () => {
  it('[CFG-01] should parse required variables and apply defaults', () => {
    const env = parseEnv({ ...validBaseEnv });

    expect(env).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      DATABASE_HOST: 'localhost',
      DATABASE_PORT: 5432,
      DATABASE_USER: 'bmx_dev',
      DATABASE_PASSWORD: 'bmx_dev_password',
      DATABASE_NAME: 'bmx_racing_dev',
      DATABASE_LOGGING: false,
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
    });
  });

  it('[CFG-02] should split CSV CORS_ORIGINS into trimmed array of valid URLs', () => {
    const env = parseEnv({
      ...validBaseEnv,
      CORS_ORIGINS: 'http://a.com, http://b.com',
    });

    expect(env.CORS_ORIGINS).toEqual(['http://a.com', 'http://b.com']);
  });

  it('[CFG-03] should parse string "false" in DATABASE_LOGGING as boolean false', () => {
    const envFalse = parseEnv({ ...validBaseEnv, DATABASE_LOGGING: 'false' });
    const envTrue = parseEnv({ ...validBaseEnv, DATABASE_LOGGING: 'true' });

    expect(envFalse.DATABASE_LOGGING).toBe(false);
    expect(envTrue.DATABASE_LOGGING).toBe(true);
  });

  it('[CFG-04] should default SWAGGER_ENABLED to false when NODE_ENV=production and omitted', () => {
    const env = parseEnv({
      ...validBaseEnv,
      NODE_ENV: 'production',
      COOKIE_SECURE: 'true',
    });

    expect(env.SWAGGER_ENABLED).toBe(false);
  });

  it('[CFG-05] should throw an Error listing DATABASE_HOST when missing', () => {
    const { DATABASE_HOST: _omitted, ...withoutHost } = validBaseEnv;

    expect(() => parseEnv(withoutHost)).toThrow(/DATABASE_HOST/);
  });

  it('[CFG-06] should reject JWT_SECRET shorter than 32 characters', () => {
    expect(() =>
      parseEnv({
        ...validBaseEnv,
        JWT_SECRET: '1234567890123456789012345678901',
      }),
    ).toThrow(/JWT_SECRET/);
  });

  it('[CFG-07] should reject when JWT_REFRESH_SECRET equals JWT_SECRET', () => {
    expect(() =>
      parseEnv({
        ...validBaseEnv,
        JWT_REFRESH_SECRET: validBaseEnv.JWT_SECRET,
      }),
    ).toThrow(/JWT_REFRESH_SECRET must differ/);
  });

  it('[CFG-08] should reject COOKIE_SECURE=false when NODE_ENV=production', () => {
    expect(() =>
      parseEnv({
        ...validBaseEnv,
        NODE_ENV: 'production',
        COOKIE_SECURE: 'false',
      }),
    ).toThrow(/COOKIE_SECURE/);
  });

  it('[CFG-09] should reject non-numeric PORT or out-of-range INVITATION_TTL_DAYS', () => {
    expect(() => parseEnv({ ...validBaseEnv, PORT: 'abc' })).toThrow(/PORT/);
    expect(() => parseEnv({ ...validBaseEnv, INVITATION_TTL_DAYS: '0' })).toThrow(
      /INVITATION_TTL_DAYS/,
    );
  });

  it('[CFG-10] should reject invalid LOG_LEVEL values', () => {
    expect(() => parseEnv({ ...validBaseEnv, LOG_LEVEL: 'verbose' })).toThrow(/LOG_LEVEL/);
  });
});
