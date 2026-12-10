import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Inject,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { PinoLogger } from 'nestjs-pino';
import { CLOCK, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors/domain-error';
import {
  buildErrorResponse,
  defaultCodeForStatus,
  type ErrorDetails,
  resolveDomainErrorStatus,
} from '../errors/error-response';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly logger: PinoLogger,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    if (exception instanceof DomainError) {
      const status = resolveDomainErrorStatus(exception);
      response.status(status).json(
        buildErrorResponse({
          status,
          code: exception.code,
          message: exception.message,
          details: exception.details,
          request,
          clock: this.clock,
        }),
      );
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const { code, message, details } = this.extractHttpExceptionPayload(exception, status);
      response.status(status).json(
        buildErrorResponse({
          status,
          code,
          message,
          details,
          request,
          clock: this.clock,
        }),
      );
      return;
    }

    this.logger.error(
      {
        err: exception instanceof Error ? exception : { thrown: String(exception) },
        correlationId: request.correlationId ?? 'unknown',
        path: request.originalUrl ?? request.url,
      },
      'Unhandled exception captured by GlobalExceptionFilter',
    );

    response.status(500).json(
      buildErrorResponse({
        status: 500,
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Internal server error',
        request,
        clock: this.clock,
      }),
    );
  }

  private extractHttpExceptionPayload(
    exception: HttpException,
    status: number,
  ): { code: string; message: string; details?: ErrorDetails } {
    const raw = exception.getResponse();
    if (typeof raw === 'string') {
      return {
        code: defaultCodeForStatus(status),
        message: raw,
      };
    }

    if (typeof raw === 'object' && raw !== null) {
      const record = raw as Record<string, unknown>;
      const code =
        typeof record.code === 'string' && record.code.length > 0
          ? record.code
          : defaultCodeForStatus(status);
      const rawMessage = record.message;
      const message = Array.isArray(rawMessage)
        ? rawMessage.join('; ')
        : typeof rawMessage === 'string'
          ? rawMessage
          : exception.message;
      const details = this.isErrorDetails(record.details) ? record.details : undefined;

      return { code, message, details };
    }

    return {
      code: defaultCodeForStatus(status),
      message: exception.message,
    };
  }

  private isErrorDetails(value: unknown): value is ErrorDetails {
    if (Array.isArray(value)) {
      return value.every((item) => typeof item === 'object' && item !== null);
    }
    return typeof value === 'object' && value !== null;
  }
}
