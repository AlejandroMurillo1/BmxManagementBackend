import type { ExecutionContext } from '@nestjs/common';
import { CurrentUser, extractCurrentUser } from './current-user.decorator';

describe('@CurrentUser() decorator', () => {
  it('[IAM-CU-01] should extract request.user from HTTP execution context', () => {
    const expectedUser = {
      userId: 'u1',
      email: 'rider@bmx.co',
      athleteProfileId: 'ath-1',
    };
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ user: expectedUser }),
      }),
    } as unknown as ExecutionContext;

    expect(typeof CurrentUser()).toBe('function');
    expect(extractCurrentUser(undefined, ctx)).toBe(expectedUser);
  });
});
