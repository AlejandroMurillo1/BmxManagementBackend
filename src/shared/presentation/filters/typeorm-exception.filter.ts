import { type ArgumentsHost, Catch, type ExceptionFilter, Inject } from '@nestjs/common';
import type { Request, Response } from 'express';
import { PinoLogger } from 'nestjs-pino';
import { EntityNotFoundError, QueryFailedError } from 'typeorm';
import { CLOCK, type Clock } from '../../domain/clock';
import { buildErrorResponse, type ErrorDetails } from '../errors/error-response';

interface PostgresDriverError {
  code?: string;
  constraint?: string;
  column?: string;
}

interface MappedDbError {
  status: number;
  code: string;
  message: string;
  details?: ErrorDetails;
}

@Catch(QueryFailedError, EntityNotFoundError)
export class TypeOrmExceptionFilter implements ExceptionFilter {
  constructor(
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly logger: PinoLogger,
  ) {}

  catch(exception: QueryFailedError | EntityNotFoundError, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    if (exception instanceof EntityNotFoundError) {
      response.status(404).json(
        buildErrorResponse({
          status: 404,
          code: 'NOT_FOUND',
          message: 'Requested entity was not found',
          request,
          clock: this.clock,
        }),
      );
      return;
    }

    const driverError = (exception.driverError ?? {}) as PostgresDriverError;
    const mapped = this.mapPostgresError(driverError);

    if (mapped.status >= 500) {
      this.logger.error(
        {
          pgCode: driverError.code,
          constraint: driverError.constraint,
          correlationId: request.correlationId ?? 'unknown',
          path: request.originalUrl ?? request.url,
        },
        'Unhandled PostgreSQL error captured by TypeOrmExceptionFilter',
      );
    }

    response.status(mapped.status).json(
      buildErrorResponse({
        status: mapped.status,
        code: mapped.code,
        message: mapped.message,
        details: mapped.details,
        request,
        clock: this.clock,
      }),
    );
  }

  private mapPostgresError(driverError: PostgresDriverError): MappedDbError {
    switch (driverError.code) {
      case '23505':
        return {
          status: 409,
          code: 'UNIQUE_VIOLATION',
          message: 'A record with the same unique value already exists',
          details: driverError.constraint ? { constraint: driverError.constraint } : undefined,
        };
      case '23503':
        return {
          status: 422,
          code: 'FOREIGN_KEY_VIOLATION',
          message: 'Referenced resource does not exist or cannot be removed',
          details: driverError.constraint ? { constraint: driverError.constraint } : undefined,
        };
      case '23514':
        return {
          status: 422,
          code: 'CHECK_VIOLATION',
          message: 'Database integrity constraint violated',
          details: driverError.constraint ? { constraint: driverError.constraint } : undefined,
        };
      case '23502':
        return {
          status: 422,
          code: 'NOT_NULL_VIOLATION',
          message: 'A required field was null',
          details: driverError.column ? { column: driverError.column } : undefined,
        };
      case '22P02':
        return {
          status: 400,
          code: 'INVALID_INPUT_SYNTAX',
          message: 'Invalid input syntax for database type',
        };
      case 'P0001':
        return {
          status: 409,
          code: 'IMMUTABLE_RECORD',
          message: 'Record is immutable and cannot be modified or deleted',
        };
      default:
        return {
          status: 500,
          code: 'DATABASE_ERROR',
          message: 'An unexpected database error occurred',
        };
    }
  }
}
