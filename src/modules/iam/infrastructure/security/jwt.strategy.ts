import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AppConfigService } from '../../../../config/app-config.service';
import { IamFacade } from '../../application/iam.facade';
import type { AuthenticatedUser } from '../../presentation/types/authenticated-user';

export interface AccessJwtPayload {
  sub?: unknown;
  email?: unknown;
  typ?: unknown;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: AppConfigService,
    private readonly iamFacade: IamFacade,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.jwt.accessSecret,
    });
  }

  async validate(payload: AccessJwtPayload): Promise<AuthenticatedUser> {
    if (
      payload.typ !== 'access' ||
      typeof payload.sub !== 'string' ||
      payload.sub.length === 0
    ) {
      throw new UnauthorizedException('Invalid access token');
    }

    const authContext = await this.iamFacade.getAuthContext(payload.sub);
    if (!authContext || !authContext.isActive) {
      throw new UnauthorizedException('User account is inactive or missing');
    }

    return {
      userId: authContext.userId,
      email: authContext.email,
      athleteProfileId: authContext.athleteProfileId,
    };
  }
}
