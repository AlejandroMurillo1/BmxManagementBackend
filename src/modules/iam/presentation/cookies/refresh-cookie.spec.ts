import type { AppConfigService } from '../../../../config/app-config.service';
import {
  buildClearRefreshCookieOptions,
  buildRefreshCookieOptions,
  REFRESH_COOKIE_NAME,
} from './refresh-cookie';

function makeConfig(cookieSecure: boolean): AppConfigService {
  return {
    cookieSecure,
    jwt: {
      refreshTtlSeconds: 604800,
    },
  } as unknown as AppConfigService;
}

describe('refresh-cookie helpers', () => {
  it('[IAM-CK-01] should build HttpOnly, SameSite=strict cookie options scoped to /api/v1/auth with 7d maxAge in ms', () => {
    expect(REFRESH_COOKIE_NAME).toBe('refresh_token');
    expect(buildRefreshCookieOptions(makeConfig(false))).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: 'strict',
      path: '/api/v1/auth',
      maxAge: 604800000,
    });
  });

  it('[IAM-CK-02] should reflect COOKIE_SECURE=true or false in secure option', () => {
    expect(buildRefreshCookieOptions(makeConfig(true)).secure).toBe(true);
    expect(buildRefreshCookieOptions(makeConfig(false)).secure).toBe(false);
  });

  it('[IAM-CK-03] should build clear-cookie options with same path and maxAge=0', () => {
    expect(buildClearRefreshCookieOptions(makeConfig(true))).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/api/v1/auth',
      maxAge: 0,
    });
  });
});
