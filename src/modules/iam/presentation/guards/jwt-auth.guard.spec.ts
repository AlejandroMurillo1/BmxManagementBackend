import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { Public } from '../../../../shared/presentation/decorators/public.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';

class SampleController {
  @Public()
  publicEndpoint(): void {}

  protectedEndpoint(): void {}
}

function makeContext(handlerName: 'publicEndpoint' | 'protectedEndpoint'): ExecutionContext {
  return {
    getHandler: () => SampleController.prototype[handlerName],
    getClass: () => SampleController,
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('[IAM-JG-01] should return true immediately for @Public() handlers without calling Passport super.canActivate', () => {
    const guard = new JwtAuthGuard(new Reflector());
    const baseProto = AuthGuard('jwt').prototype;
    const superSpy = jest.spyOn(baseProto, 'canActivate');

    expect(guard.canActivate(makeContext('publicEndpoint'))).toBe(true);
    expect(superSpy).not.toHaveBeenCalled();
  });

  it('[IAM-JG-02] should delegate to Passport super.canActivate when @Public() is absent', () => {
    const guard = new JwtAuthGuard(new Reflector());
    const superSpy = jest
      .spyOn(Object.getPrototypeOf(JwtAuthGuard.prototype), 'canActivate')
      .mockReturnValue(true);

    expect(guard.canActivate(makeContext('protectedEndpoint'))).toBe(true);
    expect(superSpy).toHaveBeenCalledTimes(1);
  });

  it('[IAM-JG-03] should throw UnauthorizedError("UNAUTHORIZED") on handleRequest error or falsy user and return user when valid', () => {
    const guard = new JwtAuthGuard(new Reflector());
    const validUser = { userId: 'u1', email: 'a@b.co', athleteProfileId: null };

    expect(guard.handleRequest(null, validUser)).toBe(validUser);
    expect(() => guard.handleRequest(null, false)).toThrow(
      expect.objectContaining({ code: 'UNAUTHORIZED' }),
    );
    expect(() => guard.handleRequest(new Error('bad jwt'), validUser)).toThrow(
      expect.objectContaining({ code: 'UNAUTHORIZED' }),
    );
  });
});
