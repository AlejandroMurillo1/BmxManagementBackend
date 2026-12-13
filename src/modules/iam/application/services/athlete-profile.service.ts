import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '../../../../shared/domain/clock';
import {
  AthleteProfile,
  type UpdateAthleteProfilePatch,
} from '../../domain/entities/athlete-profile.entity';
import type { Gender } from '../../domain/enums/gender.enum';
import { IamErrors } from '../../domain/errors/iam.errors';
import {
  ATHLETE_PROFILE_REPOSITORY,
  type AthleteProfileRepository,
} from '../../domain/repositories/athlete-profile.repository.interface';
import type { AthleteProfileSummary } from '../iam.facade.types';
import type { AthleteProfileView } from '../views/athlete-profile.view';

export interface CreateAthleteProfileForUserInput {
  birthDate?: string | null;
  gender?: Gender | null;
  category?: string | null;
}

@Injectable()
export class AthleteProfileService {
  constructor(
    @Inject(ATHLETE_PROFILE_REPOSITORY)
    private readonly athleteProfileRepo: AthleteProfileRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async createForUser(
    userId: string,
    input: CreateAthleteProfileForUserInput,
  ): Promise<AthleteProfileView> {
    const existing = await this.athleteProfileRepo.findByUserId(userId);
    if (existing) {
      throw IamErrors.athleteProfileAlreadyExists();
    }

    const profile = AthleteProfile.create(
      {
        userId,
        birthDate: input.birthDate,
        gender: input.gender,
        category: input.category,
      },
      this.clock,
    );

    await this.athleteProfileRepo.save(profile);
    return profile.toSnapshot();
  }

  async getByUserId(userId: string): Promise<AthleteProfileView> {
    const profile = await this.athleteProfileRepo.findByUserId(userId);
    if (!profile) {
      throw IamErrors.athleteProfileNotFound();
    }
    return profile.toSnapshot();
  }

  async updateForUser(
    userId: string,
    patch: UpdateAthleteProfilePatch,
  ): Promise<AthleteProfileView> {
    const profile = await this.athleteProfileRepo.findByUserId(userId);
    if (!profile) {
      throw IamErrors.athleteProfileNotFound();
    }

    profile.update(patch, this.clock);
    await this.athleteProfileRepo.save(profile);
    return profile.toSnapshot();
  }

  async findSummaryById(athleteProfileId: string): Promise<AthleteProfileSummary | null> {
    const rows = await this.athleteProfileRepo.findByIds([athleteProfileId]);
    return rows[0] ?? null;
  }

  async findSummaryByUserId(userId: string): Promise<AthleteProfileSummary | null> {
    const profile = await this.athleteProfileRepo.findByUserId(userId);
    if (!profile) {
      return null;
    }
    return this.findSummaryById(profile.id);
  }

  async findSummariesByIds(
    athleteProfileIds: readonly string[],
  ): Promise<AthleteProfileSummary[]> {
    if (athleteProfileIds.length === 0) {
      return [];
    }
    return this.athleteProfileRepo.findByIds(athleteProfileIds);
  }
}
