import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../types/authenticated-user';

export function extractCurrentUser(
  _data: unknown,
  ctx: ExecutionContext,
): AuthenticatedUser {
  const request = ctx.switchToHttp().getRequest<Request>();
  return request.user as AuthenticatedUser;
}

export const CurrentUser = createParamDecorator(extractCurrentUser);
