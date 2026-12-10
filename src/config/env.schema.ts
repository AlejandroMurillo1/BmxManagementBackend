import { z } from 'zod';

const strictBooleanFlag = (defaultValue: boolean) =>
  z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? defaultValue : val === 'true'));

const positiveIntWithDefault = (defaultValue: number) =>
  z.coerce.number().int().positive().default(defaultValue);

const baseEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    DATABASE_HOST: z.string().trim().min(1),
    DATABASE_PORT: z.coerce.number().int().min(1).max(65535).default(5432),
    DATABASE_USER: z.string().trim().min(1),
    DATABASE_PASSWORD: z.string().min(1),
    DATABASE_NAME: z.string().trim().min(1),
    DATABASE_LOGGING: strictBooleanFlag(false),
    JWT_SECRET: z.string().min(32),
    JWT_REFRESH_SECRET: z.string().min(32),
    JWT_ACCESS_TTL_SECONDS: positiveIntWithDefault(900),
    JWT_REFRESH_TTL_SECONDS: positiveIntWithDefault(604800),
    COOKIE_SECURE: strictBooleanFlag(false),
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:5173')
      .transform((raw) =>
        raw
          .split(',')
          .map((origin) => origin.trim())
          .filter((origin) => origin.length > 0),
      )
      .pipe(z.array(z.url()).min(1)),
    THROTTLE_TTL_MS: positiveIntWithDefault(60000),
    THROTTLE_LIMIT: positiveIntWithDefault(100),
    AUTH_THROTTLE_LIMIT: positiveIntWithDefault(5),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    INVITATION_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(7),
    SWAGGER_ENABLED: z.enum(['true', 'false']).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.JWT_REFRESH_SECRET === data.JWT_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_REFRESH_SECRET must differ from JWT_SECRET',
      });
    }
    if (data.NODE_ENV === 'production' && !data.COOKIE_SECURE) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true when NODE_ENV is production',
      });
    }
  });

export const envSchema = baseEnvSchema.transform((data) => ({
  ...data,
  SWAGGER_ENABLED:
    data.SWAGGER_ENABLED === undefined
      ? data.NODE_ENV !== 'production'
      : data.SWAGGER_ENABLED === 'true',
}));

export type Env = z.output<typeof envSchema>;

export function parseEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return result.data;
}
