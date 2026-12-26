import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/application/unit-of-work.port';
import { CLOCK, type Clock } from '../../../../shared/domain/clock';
import { AthleteProfile } from '../../domain/entities/athlete-profile.entity';
import { normalizeAndValidateEmail, User } from '../../domain/entities/user.entity';
import type { Gender } from '../../domain/enums/gender.enum';
import { IamErrors } from '../../domain/errors/iam.errors';
import {
  ATHLETE_PROFILE_REPOSITORY,
  type AthleteProfileRepository,
} from '../../domain/repositories/athlete-profile.repository.interface';
import {
  MEMBERSHIP_REPOSITORY,
  type MembershipRepository,
} from '../../domain/repositories/membership.repository.interface';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../../domain/repositories/user.repository.interface';
import { PASSWORD_HASHER, type PasswordHasher } from '../ports/password-hasher.port';
import type { AthleteProfileView } from '../views/athlete-profile.view';
import type { AuthResult, AuthUserView, MeMembershipView, MeView } from '../views/auth.view';
import { AuthTokenService } from './auth-token.service';

export interface RegisterInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  createAthleteProfile: boolean;
  birthDate?: string | null;
  gender?: Gender | null;
  category?: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(USER_REPOSITORY) private readonly userRepo: UserRepository,
    @Inject(ATHLETE_PROFILE_REPOSITORY)
    private readonly athleteProfileRepo: AthleteProfileRepository,
    @Inject(MEMBERSHIP_REPOSITORY) private readonly membershipRepo: MembershipRepository,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: AuthTokenService,
    @Inject(UNIT_OF_WORK) private readonly uow: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const normalizedEmail = normalizeAndValidateEmail(input.email);
    if (await this.userRepo.existsByEmail(normalizedEmail)) {
      throw IamErrors.emailAlreadyRegistered();
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    const user = User.create(
      {
        email: normalizedEmail,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
      },
      this.clock,
    );

    const profile = input.createAthleteProfile
      ? AthleteProfile.create(
          {
            userId: user.id,
            birthDate: input.birthDate,
            gender: input.gender,
            category: input.category,
          },
          this.clock,
        )
      : null;

    await this.uow.run(async () => {
      await this.userRepo.save(user);
      if (profile) {
        await this.athleteProfileRepo.save(profile);
      }
    });

    return this.buildAuthResult(user, profile?.id ?? null);
  }

  async login(rawEmail: string, password: string): Promise<AuthResult> {
    const email = rawEmail.trim().toLowerCase();
    const user = await this.userRepo.findByEmail(email);

    if (!user) {
      await this.passwordHasher.verify(null, password);
      throw IamErrors.invalidCredentials();
    }

    const passwordMatches = await this.passwordHasher.verify(user.passwordHash, password);
    if (!passwordMatches || !user.isActive) {
      throw IamErrors.invalidCredentials();
    }

    const profile = await this.athleteProfileRepo.findByUserId(user.id);
    return this.buildAuthResult(user, profile?.id ?? null);
  }

  async refresh(refreshToken: string | undefined): Promise<AuthResult> {
    if (!refreshToken || refreshToken.trim().length === 0) {
      throw IamErrors.refreshTokenMissing();
    }

    const { userId } = await this.tokenService.verifyRefreshToken(refreshToken);
    const user = await this.userRepo.findById(userId);
    if (!user || !user.isActive) {
      throw IamErrors.refreshTokenInvalid();
    }

    const profile = await this.athleteProfileRepo.findByUserId(user.id);
    return this.buildAuthResult(user, profile?.id ?? null);
  }

  async me(userId: string): Promise<MeView> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw IamErrors.userNotFound();
    }

    const [profile, orgEntries] = await Promise.all([
      this.athleteProfileRepo.findByUserId(userId),
      this.membershipRepo.findActiveOrganizationsOfUser(userId),
    ]);

    const memberships: MeMembershipView[] = [];
    for (const entry of orgEntries) {
      for (const role of entry.roles) {
        memberships.push({
          organizationId: entry.organization.id,
          organizationName: entry.organization.name,
          organizationType: entry.organization.type,
          role,
        });
      }
    }

    return {
      user: this.toAuthUserView(user),
      athleteProfile: profile ? this.toAthleteProfileView(profile) : null,
      memberships,
    };
  }

  private async buildAuthResult(
    user: User,
    athleteProfileId: string | null,
  ): Promise<AuthResult> {
    const [accessToken, refreshToken] = await Promise.all([
      this.tokenService.signAccessToken({ userId: user.id, email: user.email }),
      this.tokenService.signRefreshToken(user.id),
    ]);

    return {
      accessToken,
      refreshToken,
      expiresIn: this.tokenService.accessTtlSeconds,
      user: this.toAuthUserView(user),
      athleteProfileId,
    };
  }

  private toAuthUserView(user: User): AuthUserView {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
    };
  }

  private toAthleteProfileView(profile: AthleteProfile): AthleteProfileView {
    return profile.toSnapshot();
  }
}
