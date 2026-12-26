import { JwtService } from '@nestjs/jwt';
import type { AppConfigService } from '../../../../config/app-config.service';
import { AuthTokenService } from './auth-token.service';

const ACCESS_SECRET = 'unit-test-access-secret-key-min-32-chars';
const REFRESH_SECRET = 'unit-test-refresh-secret-key-min-32-chars';

function createService(refreshTtlSeconds = 604800): {
  service: AuthTokenService;
  jwtService: JwtService;
} {
  const jwtService = new JwtService();
  const config = {
    jwt: {
      accessSecret: ACCESS_SECRET,
      refreshSecret: REFRESH_SECRET,
      accessTtlSeconds: 900,
      refreshTtlSeconds,
    },
  } as unknown as AppConfigService;

  return {
    service: new AuthTokenService(jwtService, config),
    jwtService,
  };
}

describe('AuthTokenService', () => {
  it('[IAM-JWT-01] should sign access token with { sub, email, typ: "access" } and 900s TTL (no roles)', async () => {
    const { service, jwtService } = createService();

    const token = await service.signAccessToken({
      userId: 'user-1',
      email: 'rider@bmx.co',
    });

    const decoded = await jwtService.verifyAsync<{
      sub: string;
      email: string;
      typ: string;
      iat: number;
      exp: number;
      roles?: unknown;
    }>(token, { secret: ACCESS_SECRET });

    expect(decoded.sub).toBe('user-1');
    expect(decoded.email).toBe('rider@bmx.co');
    expect(decoded.typ).toBe('access');
    expect(decoded.exp - decoded.iat).toBe(900);
    expect(decoded.roles).toBeUndefined();
    expect(service.accessTtlSeconds).toBe(900);
  });

  it('[IAM-JWT-02] should sign refresh token with { sub, typ: "refresh" } using JWT_REFRESH_SECRET and 604800s TTL', async () => {
    const { service, jwtService } = createService();

    const token = await service.signRefreshToken('user-1');

    const decoded = await jwtService.verifyAsync<{
      sub: string;
      typ: string;
      iat: number;
      exp: number;
    }>(token, { secret: REFRESH_SECRET });

    expect(decoded.sub).toBe('user-1');
    expect(decoded.typ).toBe('refresh');
    expect(decoded.exp - decoded.iat).toBe(604800);
  });

  it('[IAM-JWT-03] should verify valid refresh token and extract userId', async () => {
    const { service } = createService();
    const token = await service.signRefreshToken('user-99');

    await expect(service.verifyRefreshToken(token)).resolves.toEqual({
      userId: 'user-99',
    });
  });

  it('[IAM-JWT-04] should reject access token passed to verifyRefreshToken with REFRESH_TOKEN_INVALID', async () => {
    const { service, jwtService } = createService();
    const accessToken = await service.signAccessToken({
      userId: 'user-1',
      email: 'a@b.co',
    });
    const wrongTypWithRefreshSecret = await jwtService.signAsync(
      { sub: 'user-1', typ: 'access' },
      { secret: REFRESH_SECRET, expiresIn: 600 },
    );

    await expect(service.verifyRefreshToken(accessToken)).rejects.toMatchObject({
      code: 'REFRESH_TOKEN_INVALID',
    });
    await expect(service.verifyRefreshToken(wrongTypWithRefreshSecret)).rejects.toMatchObject({
      code: 'REFRESH_TOKEN_INVALID',
    });
  });

  it('[IAM-JWT-05] should reject expired refresh token with REFRESH_TOKEN_INVALID', async () => {
    const { service, jwtService } = createService();
    const expiredToken = await jwtService.signAsync(
      { sub: 'user-1', typ: 'refresh' },
      { secret: REFRESH_SECRET, expiresIn: -10 },
    );

    await expect(service.verifyRefreshToken(expiredToken)).rejects.toMatchObject({
      code: 'REFRESH_TOKEN_INVALID',
    });
  });

  it('[IAM-JWT-06] should reject tampered or garbage token strings with REFRESH_TOKEN_INVALID', async () => {
    const { service } = createService();
    const valid = await service.signRefreshToken('user-1');
    const tampered = `${valid.slice(0, -4)}XXXX`;

    await expect(service.verifyRefreshToken(tampered)).rejects.toMatchObject({
      code: 'REFRESH_TOKEN_INVALID',
    });
    await expect(service.verifyRefreshToken('not-a-jwt')).rejects.toMatchObject({
      code: 'REFRESH_TOKEN_INVALID',
    });
  });
});
