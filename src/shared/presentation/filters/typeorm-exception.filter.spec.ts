import type { ArgumentsHost } from '@nestjs/common';
import type { PinoLogger } from 'nestjs-pino';
import { EntityNotFoundError, QueryFailedError } from 'typeorm';
import { FixedClock } from '../../testing/fixed-clock';
import { TypeOrmExceptionFilter } from './typeorm-exception.filter';

interface PgDriverError extends Error {
  code?: string;
  constraint?: string;
  column?: string;
  detail?: string;
}

function makeQueryFailedError(driverProps: Partial<PgDriverError>): QueryFailedError {
  const driverError = Object.assign(new Error('pg driver error'), driverProps);
  return new QueryFailedError(
    'INSERT INTO iam.users (email) VALUES ($1)',
    ['secret@bmx.co'],
    driverError,
  );
}

function createHttpHost(url = '/api/v1/db-test', correlationId = 'corr-db-01') {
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

describe('TypeOrmExceptionFilter', () => {
  const clock = new FixedClock('2026-01-15T12:00:00.000Z');
  let logger: jest.Mocked<Pick<PinoLogger, 'error' | 'warn'>>;
  let filter: TypeOrmExceptionFilter;

  beforeEach(() => {
    logger = {
      error: jest.fn(),
      warn: jest.fn(),
    };
    filter = new TypeOrmExceptionFilter(clock, logger as unknown as PinoLogger);
  });

  it('[SH-TEF-01] should map PostgreSQL 23505 to 409 UNIQUE_VIOLATION with constraint detail', () => {
    const { host, status, json } = createHttpHost();
    const err = makeQueryFailedError({ code: '23505', constraint: 'uq_users_email' });

    filter.catch(err, host);

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 409,
        code: 'UNIQUE_VIOLATION',
        details: { constraint: 'uq_users_email' },
      }),
    );
  });

  it('[SH-TEF-02] should map PostgreSQL 23503 to 422 FOREIGN_KEY_VIOLATION with constraint', () => {
    const { host, status, json } = createHttpHost();
    const err = makeQueryFailedError({ code: '23503', constraint: 'fk_users_org' });

    filter.catch(err, host);

    expect(status).toHaveBeenCalledWith(422);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 422,
        code: 'FOREIGN_KEY_VIOLATION',
        details: { constraint: 'fk_users_org' },
      }),
    );
  });

  it('[SH-TEF-03] should map PostgreSQL 23514 to 422 CHECK_VIOLATION with constraint', () => {
    const { host, status, json } = createHttpHost();
    const err = makeQueryFailedError({ code: '23514', constraint: 'ck_rpe_range' });

    filter.catch(err, host);

    expect(status).toHaveBeenCalledWith(422);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 422,
        code: 'CHECK_VIOLATION',
        details: { constraint: 'ck_rpe_range' },
      }),
    );
  });

  it('[SH-TEF-04] should map PostgreSQL 23502 to 422 NOT_NULL_VIOLATION with column', () => {
    const { host, status, json } = createHttpHost();
    const err = makeQueryFailedError({ code: '23502', column: 'user_id' });

    filter.catch(err, host);

    expect(status).toHaveBeenCalledWith(422);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 422,
        code: 'NOT_NULL_VIOLATION',
        details: { column: 'user_id' },
      }),
    );
  });

  it('[SH-TEF-05] should map PostgreSQL 22P02 to 400 INVALID_INPUT_SYNTAX', () => {
    const { host, status, json } = createHttpHost();
    const err = makeQueryFailedError({ code: '22P02' });

    filter.catch(err, host);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        code: 'INVALID_INPUT_SYNTAX',
      }),
    );
  });

  it('[SH-TEF-06] should map PostgreSQL P0001 (trigger exception) to 409 IMMUTABLE_RECORD', () => {
    const { host, status, json } = createHttpHost();
    const err = makeQueryFailedError({ code: 'P0001' });

    filter.catch(err, host);

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 409,
        code: 'IMMUTABLE_RECORD',
      }),
    );
  });

  it('[SH-TEF-07] should map EntityNotFoundError to 404 NOT_FOUND', () => {
    const { host, status, json } = createHttpHost();
    const err = new EntityNotFoundError('UserOrmEntity', { id: '123' });

    filter.catch(err, host);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        code: 'NOT_FOUND',
      }),
    );
  });

  it('[SH-TEF-08] should map unknown database error codes (e.g. 40P01) to 500 DATABASE_ERROR and log error', () => {
    const { host, status, json } = createHttpHost();
    const err = makeQueryFailedError({
      code: '40P01',
      detail: 'Process 123 waits for ShareLock',
    });

    filter.catch(err, host);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        code: 'DATABASE_ERROR',
      }),
    );
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it('[SH-TEF-09] should never leak SQL query, parameters or raw driver detail in response body', () => {
    const { host, json } = createHttpHost();
    const err = makeQueryFailedError({
      code: '23505',
      constraint: 'uq_users_email',
      detail: 'Key (email)=(secret@bmx.co) already exists.',
    });

    filter.catch(err, host);

    const body = json.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(body).not.toHaveProperty('query');
    expect(body).not.toHaveProperty('parameters');
    expect(body).not.toHaveProperty('detail');
    expect(JSON.stringify(body)).not.toContain('secret@bmx.co');
  });

  it('should omit details when driverError lacks constraint or column metadata', () => {
    for (const code of ['23505', '23503', '23514', '23502']) {
      const { host, json } = createHttpHost();
      filter.catch(makeQueryFailedError({ code }), host);
      const body = json.mock.calls[0]?.[0] as Record<string, unknown>;
      expect('details' in body).toBe(false);
    }
  });
});
