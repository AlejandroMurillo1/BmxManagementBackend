import {
  type ArgumentsHost,
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { PinoLogger } from 'nestjs-pino';
import {
  BusinessRuleViolationError,
  ConflictError,
  ForbiddenError,
  GoneError,
  NotFoundError,
  UnauthorizedError,
  ValidationDomainError,
} from '../../domain/errors/domain-error';
import { FixedClock } from '../../testing/fixed-clock';
import { GlobalExceptionFilter } from './global-exception.filter';

function createHttpHost(url = '/api/v1/test', correlationId = 'corr-filter-01') {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const request = { originalUrl: url, correlationId };
  const response = { status };

  const host = {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;

  return { host, status, json };
}

describe('GlobalExceptionFilter', () => {
  const clock = new FixedClock('2026-01-15T12:00:00.000Z');
  let logger: jest.Mocked<Pick<PinoLogger, 'error' | 'warn'>>;
  let filter: GlobalExceptionFilter;

  beforeEach(() => {
    logger = {
      error: jest.fn(),
      warn: jest.fn(),
    };
    filter = new GlobalExceptionFilter(clock, logger as unknown as PinoLogger);
  });

  it('[SH-GEF-01] should map NotFoundError to 404 preserving domain code', () => {
    const { host, status, json } = createHttpHost();

    filter.catch(new NotFoundError('USER_NOT_FOUND', 'User was not found'), host);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        error: 'Not Found',
        code: 'USER_NOT_FOUND',
        message: 'User was not found',
      }),
    );
  });

  it('[SH-GEF-02] should map every DomainError subclass to its canonical HTTP status', () => {
    const cases = [
      [new ValidationDomainError('VAL', 'invalid'), 422],
      [new BusinessRuleViolationError('RULE', 'violated'), 422],
      [new ConflictError('CNF', 'conflict'), 409],
      [new ForbiddenError('FRB', 'forbidden'), 403],
      [new UnauthorizedError('UNA', 'unauthorized'), 401],
      [new GoneError('GON', 'gone'), 410],
    ] as const;

    for (const [err, expectedStatus] of cases) {
      const { host, status, json } = createHttpHost();
      filter.catch(err, host);
      expect(status).toHaveBeenCalledWith(expectedStatus);
      expect(json).toHaveBeenCalledWith(expect.objectContaining({ code: err.code }));
    }
  });

  it('[SH-GEF-03] should preserve custom code and details from BadRequestException (ValidationPipe)', () => {
    const { host, status, json } = createHttpHost();
    const exception = new BadRequestException({
      code: 'VALIDATION_FAILED',
      message: 'Validation failed',
      details: [{ field: 'email', constraints: ['must be email'] }],
    });

    filter.catch(exception, host);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        code: 'VALIDATION_FAILED',
        details: [{ field: 'email', constraints: ['must be email'] }],
      }),
    );
  });

  it('[SH-GEF-04] should derive canonical codes for Nest HttpExceptions without explicit code', () => {
    const cases = [
      [new NotFoundException('Cannot GET /x'), 404, 'NOT_FOUND'],
      [new HttpException('Too Many Requests', HttpStatus.TOO_MANY_REQUESTS), 429, 'TOO_MANY_REQUESTS'],
      [new UnauthorizedException(), 401, 'UNAUTHORIZED'],
      [new ForbiddenException(), 403, 'FORBIDDEN'],
      [new ServiceUnavailableException('DB down'), 503, 'SERVICE_UNAVAILABLE'],
    ] as const;

    for (const [exc, expectedStatus, expectedCode] of cases) {
      const { host, status, json } = createHttpHost();
      filter.catch(exc, host);
      expect(status).toHaveBeenCalledWith(expectedStatus);
      expect(json).toHaveBeenCalledWith(expect.objectContaining({ code: expectedCode }));
    }
  });

  it('[SH-GEF-05] should use string response directly as message when HttpException carries a string', () => {
    const { host, json } = createHttpHost();

    filter.catch(new HttpException('Custom string error', 400), host);

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Custom string error',
      }),
    );
  });

  it('[SH-GEF-06] should mask unexpected Error instances with 500 INTERNAL_SERVER_ERROR and log stack', () => {
    const { host, status, json } = createHttpHost();

    filter.catch(new Error('boom secret internal detail'), host);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Internal server error',
      }),
    );
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it('[SH-GEF-07] should safely handle non-Error thrown primitives with 500', () => {
    const { host, status, json } = createHttpHost();

    filter.catch('unexpected-string-throw', host);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Internal server error',
      }),
    );
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it('[SH-GEF-08] should include details in response body when DomainError provides details', () => {
    const { host, json } = createHttpHost();

    filter.catch(
      new ConflictError('DUPLICATE', 'Duplicate entry', { field: 'token' }),
      host,
    );

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        details: { field: 'token' },
      }),
    );
  });

  it('should join array messages on standard Nest BadRequestException', () => {
    const { host, json } = createHttpHost();

    filter.catch(new BadRequestException(['err one', 'err two']), host);

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'err one; err two',
      }),
    );
  });
});
