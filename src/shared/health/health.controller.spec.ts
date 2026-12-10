import { ServiceUnavailableException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { DataSource } from 'typeorm';
import { IS_PUBLIC_KEY } from '../presentation/decorators/public.decorator';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('should mark HealthController or check() as @Public()', () => {
    const reflector = new Reflector();
    const isPublic = reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      HealthController.prototype.check,
      HealthController,
    ]);
    expect(isPublic).toBe(true);
  });

  it('[SH-HC-01] should return { status: "ok", database: "up" } when SELECT 1 succeeds', async () => {
    const dataSource = {
      query: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    } as unknown as DataSource;
    const controller = new HealthController(dataSource);

    await expect(controller.check()).resolves.toEqual({
      status: 'ok',
      database: 'up',
    });
    expect(dataSource.query).toHaveBeenCalledWith('SELECT 1');
  });

  it('[SH-HC-02] should throw ServiceUnavailableException SERVICE_UNAVAILABLE when DB query fails', async () => {
    const dataSource = {
      query: jest.fn().mockRejectedValue(new Error('connection refused')),
    } as unknown as DataSource;
    const controller = new HealthController(dataSource);

    let caught: unknown;
    try {
      await controller.check();
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ServiceUnavailableException);
    expect((caught as ServiceUnavailableException).getResponse()).toEqual(
      expect.objectContaining({
        code: 'SERVICE_UNAVAILABLE',
      }),
    );
  });
});
