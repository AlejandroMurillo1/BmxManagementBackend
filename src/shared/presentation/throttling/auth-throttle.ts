import { type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';

export const AUTH_THROTTLE_KEY = 'auth-throttle';

export const AuthThrottle = (): MethodDecorator & ClassDecorator =>
  SetMetadata(AUTH_THROTTLE_KEY, true);

export function shouldSkipAuthThrottle(ctx: ExecutionContext, reflector: Reflector): boolean {
  const isAuthThrottled = reflector.getAllAndOverride<boolean>(AUTH_THROTTLE_KEY, [
    ctx.getHandler(),
    ctx.getClass(),
  ]);
  return !isAuthThrottled;
}
