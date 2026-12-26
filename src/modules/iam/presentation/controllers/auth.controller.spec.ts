import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { Request, Response } from 'express';
import { AppConfigService } from '../../../../config/app-config.service';
import { IS_PUBLIC_KEY } from '../../../../shared/presentation/decorators/public.decorator';
import { AUTH_THROTTLE_KEY } from '../../../../shared/presentation/throttling/auth-throttle';
import { AuthService } from '../../application/services/auth.service';
import type { AuthResult } from '../../application/views/auth.view';
import { Gender } from '../../domain/enums/gender.enum';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { OrganizationType } from '../../domain/enums/organization-type.enum';
import { REFRESH_COOKIE_NAME } from '../cookies/refresh-cookie';
import { AuthController } from './auth.controller';

const sampleAuthResult: AuthResult = {
  accessToken: 'jwt-access-token',
  refreshToken: 'jwt-refresh-token-secret',
  expiresIn: 900,
  user: {
    id: 'user-1',
    email: 'mariana@bmx.co',
    firstName: 'Mariana',
    lastName: 'Pajon',
  },
  athleteProfileId: 'ath-1',
};

describe('AuthController', () => {
  let controller: AuthController;
  let authService: jest.Mocked<
    Pick<AuthService, 'register' | 'login' | 'refresh' | 'me'>
  >;

  beforeEach(async () => {
    authService = {
      register: jest.fn().mockResolvedValue(sampleAuthResult),
      login: jest.fn().mockResolvedValue(sampleAuthResult),
      refresh: jest.fn().mockResolvedValue(sampleAuthResult),
      me: jest.fn().mockResolvedValue({
        user: sampleAuthResult.user,
        athleteProfile: {
          id: 'ath-1',
          userId: 'user-1',
          birthDate: '1991-10-10',
          gender: Gender.FEMALE,
          category: 'Elite',
          createdAt: new Date('2026-01-15T12:00:00.000Z'),
          updatedAt: new Date('2026-01-15T12:00:00.000Z'),
        },
        memberships: [
          {
            organizationId: 'org-1',
            organizationName: 'Selección',
            organizationType: OrganizationType.SELECTION,
            role: MembershipRole.ATHLETE,
          },
        ],
      }),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: authService },
        {
          provide: AppConfigService,
          useValue: {
            cookieSecure: false,
            jwt: { refreshTtlSeconds: 604800 },
          },
        },
      ],
    }).compile();

    controller = moduleRef.get(AuthController);
  });

  it('[IAM-CTL-01] [IAM-CTL-07] should register user, set refresh_token HttpOnly cookie and exclude refreshToken/passwordHash from response body', async () => {
    const cookie = jest.fn();
    const res = { cookie } as unknown as Response;

    const body = await controller.register(
      {
        email: 'mariana@bmx.co',
        password: 'Password123!',
        firstName: 'Mariana',
        lastName: 'Pajon',
        createAthleteProfile: true,
      },
      res,
    );

    expect(authService.register).toHaveBeenCalledTimes(1);
    expect(cookie).toHaveBeenCalledWith(
      REFRESH_COOKIE_NAME,
      'jwt-refresh-token-secret',
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'strict',
        path: '/api/v1/auth',
      }),
    );
    expect(body.accessToken).toBe('jwt-access-token');
    expect(body.tokenType).toBe('Bearer');
    expect(JSON.stringify(body)).not.toContain('refreshToken');
    expect(JSON.stringify(body)).not.toContain('passwordHash');
    expect(JSON.stringify(body)).not.toContain('jwt-refresh-token-secret');
  });

  it('[IAM-CTL-02] should login user, set refresh_token cookie and return AuthResponseDto', async () => {
    const cookie = jest.fn();
    const res = { cookie } as unknown as Response;

    const body = await controller.login(
      { email: 'mariana@bmx.co', password: 'Password123!' },
      res,
    );

    expect(authService.login).toHaveBeenCalledWith('mariana@bmx.co', 'Password123!');
    expect(cookie).toHaveBeenCalledTimes(1);
    expect(body.user.id).toBe('user-1');
  });

  it('[IAM-CTL-03] should read refresh_token cookie from request and set rotated cookie on refresh()', async () => {
    const req = {
      cookies: { [REFRESH_COOKIE_NAME]: 'incoming-refresh-cookie' },
    } as unknown as Request;
    const cookie = jest.fn();
    const res = { cookie } as unknown as Response;

    const body = await controller.refresh(req, res);

    expect(authService.refresh).toHaveBeenCalledWith('incoming-refresh-cookie');
    expect(cookie).toHaveBeenCalledWith(
      REFRESH_COOKIE_NAME,
      'jwt-refresh-token-secret',
      expect.any(Object),
    );
    expect(body.accessToken).toBe('jwt-access-token');
  });

  it('[IAM-CTL-04] should clear refresh_token cookie on logout()', () => {
    const clearCookie = jest.fn();
    const res = { clearCookie } as unknown as Response;

    controller.logout(res);

    expect(clearCookie).toHaveBeenCalledWith(
      REFRESH_COOKIE_NAME,
      expect.objectContaining({ path: '/api/v1/auth', maxAge: 0 }),
    );
  });

  it('[IAM-CTL-05] should delegate me() with authenticated user.userId and format MeResponseDto', async () => {
    const dto = await controller.me({
      userId: 'user-1',
      email: 'mariana@bmx.co',
      athleteProfileId: 'ath-1',
    });

    expect(authService.me).toHaveBeenCalledWith('user-1');
    expect(dto.athleteProfile?.id).toBe('ath-1');
    expect(dto.memberships).toHaveLength(1);
  });

  it('[IAM-CTL-08] should attach @Public() and @AuthThrottle() metadata to register, login and refresh, and @Public() only to logout', () => {
    const reflector = new Reflector();

    for (const method of [
      AuthController.prototype.register,
      AuthController.prototype.login,
      AuthController.prototype.refresh,
    ]) {
      expect(reflector.get(IS_PUBLIC_KEY, method)).toBe(true);
      expect(reflector.get(AUTH_THROTTLE_KEY, method)).toBe(true);
    }

    expect(reflector.get(IS_PUBLIC_KEY, AuthController.prototype.logout)).toBe(true);
    expect(reflector.get(AUTH_THROTTLE_KEY, AuthController.prototype.logout)).toBeUndefined();
    expect(reflector.get(IS_PUBLIC_KEY, AuthController.prototype.me)).toBeUndefined();
  });
});
