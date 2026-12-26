import { UnauthorizedException } from '@nestjs/common';
import type { AppConfigService } from '../../../../config/app-config.service';
import type { IamFacade } from '../../application/iam.facade';
import { JwtStrategy } from './jwt.strategy';

function setup() {
  const config = {
    jwt: {
      accessSecret: 'strategy-test-access-secret-key-min-32-chars',
    },
  } as unknown as AppConfigService;

  const iamFacade: jest.Mocked<Pick<IamFacade, 'getAuthContext'>> = {
    getAuthContext: jest.fn(),
  };

  const strategy = new JwtStrategy(config, iamFacade as unknown as IamFacade);
  return { strategy, iamFacade };
}

describe('JwtStrategy', () => {
  it('[IAM-STR-01] should return AuthenticatedUser when typ="access" and user is active', async () => {
    const { strategy, iamFacade } = setup();
    iamFacade.getAuthContext.mockResolvedValue({
      userId: 'u1',
      email: 'rider@bmx.co',
      isActive: true,
      athleteProfileId: 'ath-1',
    });

    await expect(
      strategy.validate({ sub: 'u1', email: 'rider@bmx.co', typ: 'access' }),
    ).resolves.toEqual({
      userId: 'u1',
      email: 'rider@bmx.co',
      athleteProfileId: 'ath-1',
    });
  });

  it('[IAM-STR-02] should reject refresh tokens or missing sub with UnauthorizedException', async () => {
    const { strategy, iamFacade } = setup();

    await expect(
      strategy.validate({ sub: 'u1', typ: 'refresh' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    await expect(
      strategy.validate({ sub: '', typ: 'access' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(iamFacade.getAuthContext).not.toHaveBeenCalled();
  });

  it('[IAM-STR-03] should reject non-existent or deactivated users immediately with UnauthorizedException', async () => {
    const { strategy, iamFacade } = setup();

    iamFacade.getAuthContext.mockResolvedValueOnce(null);
    await expect(
      strategy.validate({ sub: 'missing', typ: 'access' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    iamFacade.getAuthContext.mockResolvedValueOnce({
      userId: 'u1',
      email: 'a@b.co',
      isActive: false,
      athleteProfileId: null,
    });
    await expect(
      strategy.validate({ sub: 'u1', typ: 'access' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
