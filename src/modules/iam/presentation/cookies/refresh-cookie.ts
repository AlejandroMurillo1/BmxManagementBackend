import type { CookieOptions } from 'express';
import type { AppConfigService } from '../../../../config/app-config.service';

export const REFRESH_COOKIE_NAME = 'refresh_token';
export const REFRESH_COOKIE_PATH = '/api/v1/auth';

export function buildRefreshCookieOptions(config: AppConfigService): CookieOptions {
  return {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'strict',
    path: REFRESH_COOKIE_PATH,
    maxAge: config.jwt.refreshTtlSeconds * 1000,
  };
}

export function buildClearRefreshCookieOptions(config: AppConfigService): CookieOptions {
  return {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'strict',
    path: REFRESH_COOKIE_PATH,
    maxAge: 0,
  };
}
