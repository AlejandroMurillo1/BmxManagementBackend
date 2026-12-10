import { STATUS_CODES } from 'node:http';
import type { Request } from 'express';
import type { Clock } from '../../domain/clock';
import {
  BusinessRuleViolationError,
  ConflictError,
  type DomainError,
  ForbiddenError,
  GoneError,
  NotFoundError,
  UnauthorizedError,
  ValidationDomainError,
} from '../../domain/errors/domain-error';

export type ErrorDetails = Record<string, unknown> | Array<Record<string, unknown>>;

export interface ErrorResponseBody {
  statusCode: number;
  error: string;
  code: string;
  message: string;
  details?: ErrorDetails;
  correlationId: string;
  timestamp: string;
  path: string;
}

export interface BuildErrorResponseParams {
  status: number;
  code: string;
  message: string;
  details?: ErrorDetails;
  request: Request;
  clock: Clock;
}

export function buildErrorResponse(params: BuildErrorResponseParams): ErrorResponseBody {
  const { status, code, message, details, request, clock } = params;
  const base: ErrorResponseBody = {
    statusCode: status,
    error: STATUS_CODES[status] ?? 'Error',
    code,
    message,
    correlationId: request.correlationId ?? 'unknown',
    timestamp: clock.now().toISOString(),
    path: request.originalUrl ?? request.url ?? '/',
  };

  if (details !== undefined) {
    base.details = details;
  }

  return base;
}

export function resolveDomainErrorStatus(error: DomainError): number {
  if (error instanceof NotFoundError) return 404;
  if (error instanceof ConflictError) return 409;
  if (error instanceof ForbiddenError) return 403;
  if (error instanceof UnauthorizedError) return 401;
  if (error instanceof GoneError) return 410;
  if (error instanceof ValidationDomainError || error instanceof BusinessRuleViolationError) {
    return 422;
  }
  return 400;
}

const HTTP_STATUS_DEFAULT_CODES: Readonly<Record<number, string>> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  410: 'GONE',
  422: 'UNPROCESSABLE_ENTITY',
  429: 'TOO_MANY_REQUESTS',
  500: 'INTERNAL_SERVER_ERROR',
  503: 'SERVICE_UNAVAILABLE',
};

export function defaultCodeForStatus(status: number): string {
  return HTTP_STATUS_DEFAULT_CODES[status] ?? `HTTP_${status}`;
}
