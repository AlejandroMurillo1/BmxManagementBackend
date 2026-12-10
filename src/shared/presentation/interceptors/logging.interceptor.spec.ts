import { type CallHandler, type ExecutionContext, NotFoundException } from '@nestjs/common';
import type { PinoLogger } from 'nestjs-pino';
import { lastValueFrom, of, throwError } from 'rxjs';
import { ConflictError } from '../../domain/errors/domain-error';
import { LoggingInterceptor } from './logging.interceptor';

function createHttpExecutionContext(overrides?: {
  contextType?: string;
  user?: { userId: string };
  statusCode?: number;
  correlationId?: string;
}): ExecutionContext {
  const req = {
    method: 'GET',
    originalUrl: '/api/v1/items',
    correlationId: overrides?.correlationId ?? 'corr-log-01',
    user: overrides?.user,
  };
  const res = {
    statusCode: overrides?.statusCode ?? 200,
  };

  return {
    getType: () => overrides?.contextType ?? 'http',
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => res,
    }),
  } as unknown as ExecutionContext;
}

describe('LoggingInterceptor', () => {
  let logger: jest.Mocked<Pick<PinoLogger, 'info' | 'warn' | 'error'>>;
  let interceptor: LoggingInterceptor;

  beforeEach(() => {
    logger = {
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };
    interceptor = new LoggingInterceptor(logger as unknown as PinoLogger);
  });

  it('[SH-LOG-01] should log info with correlationId, method, path, statusCode, durationMs and userId on success', async () => {
    const ctx = createHttpExecutionContext({ user: { userId: 'user-123' }, statusCode: 201 });
    const next: CallHandler = { handle: () => of({ ok: true }) };

    const result = await lastValueFrom(interceptor.intercept(ctx, next));

    expect(result).toEqual({ ok: true });
    expect(logger.info).toHaveBeenCalledTimes(1);
    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({
        correlationId: 'corr-log-01',
        method: 'GET',
        path: '/api/v1/items',
        statusCode: 201,
        userId: 'user-123',
        durationMs: expect.any(Number),
      }),
      'HTTP request completed',
    );
  });

  it('[SH-LOG-02] should omit userId when request is unauthenticated', async () => {
    const ctx = createHttpExecutionContext();
    const next: CallHandler = { handle: () => of({ ok: true }) };

    await lastValueFrom(interceptor.intercept(ctx, next));

    const loggedPayload = logger.info.mock.calls[0]?.[0] as Record<string, unknown>;
    expect('userId' in loggedPayload).toBe(false);
  });

  it('[SH-LOG-03] should log warn with 4xx statusCode and rethrow HttpException untouched', async () => {
    const ctx = createHttpExecutionContext();
    const notFound = new NotFoundException('Not found');
    const next: CallHandler = { handle: () => throwError(() => notFound) };

    await expect(lastValueFrom(interceptor.intercept(ctx, next))).rejects.toBe(notFound);
    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 404, path: '/api/v1/items' }),
      'HTTP request failed with client error',
    );
  });

  it('[SH-LOG-04] should log error with statusCode 500 and rethrow unexpected Error untouched', async () => {
    const ctx = createHttpExecutionContext();
    const unexpected = new Error('Unexpected crash');
    const next: CallHandler = { handle: () => throwError(() => unexpected) };

    await expect(lastValueFrom(interceptor.intercept(ctx, next))).rejects.toBe(unexpected);
    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 500, path: '/api/v1/items' }),
      'HTTP request failed with server error',
    );
  });

  it('[SH-LOG-05] should pass through non-HTTP execution contexts without logging', async () => {
    const ctx = createHttpExecutionContext({ contextType: 'rpc' });
    const next: CallHandler = { handle: () => of('rpc-result') };

    const result = await lastValueFrom(interceptor.intercept(ctx, next));

    expect(result).toBe('rpc-result');
    expect(logger.info).not.toHaveBeenCalled();
    expect(logger.warn).not.toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('should log warn with mapped 4xx status when handler throws a DomainError and fallback correlationId/url', async () => {
    const req = { method: 'POST', url: '/api/v1/fallback-url' };
    const res = { statusCode: 409 };
    const ctx = {
      getType: () => 'http',
      switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
    } as unknown as ExecutionContext;
    const conflict = new ConflictError('DUPLICATE', 'Duplicate');
    const next: CallHandler = { handle: () => throwError(() => conflict) };

    await expect(lastValueFrom(interceptor.intercept(ctx, next))).rejects.toBe(conflict);
    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 409,
        correlationId: 'unknown',
        path: '/api/v1/fallback-url',
      }),
      'HTTP request failed with client error',
    );
  });
});
