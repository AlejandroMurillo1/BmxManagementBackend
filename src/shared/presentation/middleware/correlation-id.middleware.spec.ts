import type { NextFunction, Request, Response } from 'express';
import { CORRELATION_ID_HEADER } from '../correlation/correlation-id';
import { CorrelationIdMiddleware } from './correlation-id.middleware';

describe('CorrelationIdMiddleware', () => {
  it('[SH-CIDM-01] should preserve existing req.correlationId set by pino and mirror it in response header', () => {
    const middleware = new CorrelationIdMiddleware();
    const req = {
      correlationId: 'existing-pino-id-1234',
      headers: { [CORRELATION_ID_HEADER]: 'different-header-id' },
    } as unknown as Request;
    const setHeader = jest.fn();
    const res = { setHeader } as unknown as Response;
    const next: NextFunction = jest.fn();

    middleware.use(req, res, next);

    expect(req.correlationId).toBe('existing-pino-id-1234');
    expect(setHeader).toHaveBeenCalledWith(CORRELATION_ID_HEADER, 'existing-pino-id-1234');
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('[SH-CIDM-02] should resolve correlationId from header when req.correlationId is absent, assign it and call next once', () => {
    const middleware = new CorrelationIdMiddleware();
    const req = {
      headers: { [CORRELATION_ID_HEADER]: 'client-corr-id-0001' },
    } as unknown as Request;
    const setHeader = jest.fn();
    const res = { setHeader } as unknown as Response;
    const next: NextFunction = jest.fn();

    middleware.use(req, res, next);

    expect(req.correlationId).toBe('client-corr-id-0001');
    expect(setHeader).toHaveBeenCalledWith(CORRELATION_ID_HEADER, 'client-corr-id-0001');
    expect(next).toHaveBeenCalledTimes(1);
  });
});
