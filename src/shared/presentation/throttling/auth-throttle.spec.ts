import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AUTH_THROTTLE_KEY, AuthThrottle, shouldSkipAuthThrottle } from './auth-throttle';

class RegularController {
  @AuthThrottle()
  login(): void {}

  health(): void {}
}

@AuthThrottle()
class AuthClassController {
  refresh(): void {}
}

function makeContext(cls: new () => object, handlerName: string): ExecutionContext {
  const proto = cls.prototype as Record<string, (...args: unknown[]) => unknown>;
  return {
    getHandler: () => proto[handlerName],
    getClass: () => cls,
  } as unknown as ExecutionContext;
}

describe('AuthThrottle decorator and shouldSkipAuthThrottle', () => {
  const reflector = new Reflector();

  it('should define AUTH_THROTTLE_KEY metadata constant', () => {
    expect(AUTH_THROTTLE_KEY).toBe('auth-throttle');
  });

  it('[SH-THR-01] should NOT skip auth throttling on a handler decorated with @AuthThrottle()', () => {
    const ctx = makeContext(RegularController, 'login');
    expect(shouldSkipAuthThrottle(ctx, reflector)).toBe(false);
  });

  it('[SH-THR-02] should skip auth throttling on a handler without @AuthThrottle()', () => {
    const ctx = makeContext(RegularController, 'health');
    expect(shouldSkipAuthThrottle(ctx, reflector)).toBe(true);
  });

  it('[SH-THR-03] should NOT skip auth throttling for any handler when @AuthThrottle() is applied at class level', () => {
    const ctx = makeContext(AuthClassController, 'refresh');
    expect(shouldSkipAuthThrottle(ctx, reflector)).toBe(false);
  });
});
