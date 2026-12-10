import type { Request } from 'express';
import { DomainError } from '../../domain/errors/domain-error';
import { FixedClock } from '../../testing/fixed-clock';
import {
  buildErrorResponse,
  defaultCodeForStatus,
  resolveDomainErrorStatus,
} from './error-response';

class CustomUnknownDomainError extends DomainError {
  constructor() {
    super('CUSTOM', 'custom');
  }
}

describe('buildErrorResponse', () => {
  const clock = new FixedClock('2026-01-15T12:00:00.000Z');

  it('[SH-RESP-01] should build standard ErrorResponseBody with status phrase, clock ISO, path and correlationId', () => {
    const request = {
      originalUrl: '/api/v1/auth/register',
      correlationId: 'corr-12345678',
    } as unknown as Request;

    const body = buildErrorResponse({
      status: 409,
      code: 'EMAIL_ALREADY_REGISTERED',
      message: 'Email already exists',
      details: { email: 'rider@bmx.co' },
      request,
      clock,
    });

    expect(body).toEqual({
      statusCode: 409,
      error: 'Conflict',
      code: 'EMAIL_ALREADY_REGISTERED',
      message: 'Email already exists',
      details: { email: 'rider@bmx.co' },
      correlationId: 'corr-12345678',
      timestamp: '2026-01-15T12:00:00.000Z',
      path: '/api/v1/auth/register',
    });
  });

  it('[SH-RESP-02] should omit the details key completely when details is undefined', () => {
    const request = {
      originalUrl: '/api/v1/users/me',
      correlationId: 'corr-12345678',
    } as unknown as Request;

    const body = buildErrorResponse({
      status: 404,
      code: 'USER_NOT_FOUND',
      message: 'User not found',
      request,
      clock,
    });

    expect('details' in body).toBe(false);
    expect(body.error).toBe('Not Found');
  });

  it('[SH-RESP-03] should fallback correlationId to "unknown" and path to req.url when missing', () => {
    const request = {
      url: '/api/v1/fallback',
    } as unknown as Request;

    const body = buildErrorResponse({
      status: 500,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Internal server error',
      request,
      clock,
    });

    expect(body.correlationId).toBe('unknown');
    expect(body.path).toBe('/api/v1/fallback');
    expect(body.error).toBe('Internal Server Error');
  });

  it('should handle unknown HTTP status codes, empty request urls and unknown DomainError subclasses', () => {
    const body = buildErrorResponse({
      status: 599,
      code: defaultCodeForStatus(599),
      message: 'Custom error',
      request: {} as unknown as Request,
      clock,
    });

    expect(body.error).toBe('Error');
    expect(body.code).toBe('HTTP_599');
    expect(body.path).toBe('/');
    expect(resolveDomainErrorStatus(new CustomUnknownDomainError())).toBe(400);
  });
});
