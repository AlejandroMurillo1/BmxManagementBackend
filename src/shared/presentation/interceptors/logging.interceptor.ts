import {
  type CallHandler,
  type ExecutionContext,
  HttpException,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { PinoLogger } from 'nestjs-pino';
import { type Observable, tap } from 'rxjs';
import { DomainError } from '../../domain/errors/domain-error';
import { resolveDomainErrorStatus } from '../errors/error-response';

type RequestWithOptionalUser = Omit<Request, 'user'> & {
  user?: { userId?: string };
};

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: PinoLogger) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const startedAt = Date.now();
    const http = context.switchToHttp();
    const request = http.getRequest<RequestWithOptionalUser>();
    const response = http.getResponse<Response>();

    const buildLogContext = (statusCode: number): Record<string, unknown> => {
      const payload: Record<string, unknown> = {
        correlationId: request.correlationId ?? 'unknown',
        method: request.method,
        path: request.originalUrl ?? request.url,
        statusCode,
        durationMs: Date.now() - startedAt,
      };
      const userId = request.user?.userId;
      if (typeof userId === 'string' && userId.length > 0) {
        payload.userId = userId;
      }
      return payload;
    };

    return next.handle().pipe(
      tap({
        next: () => {
          this.logger.info(buildLogContext(response.statusCode), 'HTTP request completed');
        },
        error: (err: unknown) => {
          const statusCode = this.resolveErrorStatus(err);
          const logCtx = buildLogContext(statusCode);
          if (statusCode < 500) {
            this.logger.warn(logCtx, 'HTTP request failed with client error');
          } else {
            this.logger.error(logCtx, 'HTTP request failed with server error');
          }
        },
      }),
    );
  }

  private resolveErrorStatus(err: unknown): number {
    if (err instanceof HttpException) {
      return err.getStatus();
    }
    if (err instanceof DomainError) {
      return resolveDomainErrorStatus(err);
    }
    return 500;
  }
}
