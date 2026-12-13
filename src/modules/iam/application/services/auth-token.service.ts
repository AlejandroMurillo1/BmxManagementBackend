import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AppConfigService } from '../../../../config/app-config.service';
import { IamErrors } from '../../domain/errors/iam.errors';

export interface SignAccessTokenInput {
  userId: string;
  email: string;
}

export interface VerifiedRefreshPayload {
  userId: string;
}

@Injectable()
export class AuthTokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: AppConfigService,
  ) {}

  get accessTtlSeconds(): number {
    return this.config.jwt.accessTtlSeconds;
  }

  async signAccessToken(input: SignAccessTokenInput): Promise<string> {
    return this.jwtService.signAsync(
      {
        sub: input.userId,
        email: input.email,
        typ: 'access',
        jti: randomUUID(),
      },
      {
        secret: this.config.jwt.accessSecret,
        expiresIn: this.config.jwt.accessTtlSeconds,
      },
    );
  }

  async signRefreshToken(userId: string): Promise<string> {
    return this.jwtService.signAsync(
      {
        sub: userId,
        typ: 'refresh',
        jti: randomUUID(),
      },
      {
        secret: this.config.jwt.refreshSecret,
        expiresIn: this.config.jwt.refreshTtlSeconds,
      },
    );
  }

  async verifyRefreshToken(token: string): Promise<VerifiedRefreshPayload> {
    try {
      const payload = await this.jwtService.verifyAsync<{
        sub?: unknown;
        typ?: unknown;
      }>(token, {
        secret: this.config.jwt.refreshSecret,
      });

      if (
        payload.typ !== 'refresh' ||
        typeof payload.sub !== 'string' ||
        payload.sub.length === 0
      ) {
        throw IamErrors.refreshTokenInvalid();
      }

      return { userId: payload.sub };
    } catch {
      throw IamErrors.refreshTokenInvalid();
    }
  }
}
