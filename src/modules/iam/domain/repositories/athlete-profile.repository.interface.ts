import type { AthleteProfile } from '../entities/athlete-profile.entity';
import type { Gender } from '../enums/gender.enum';

export const ATHLETE_PROFILE_REPOSITORY = Symbol('ATHLETE_PROFILE_REPOSITORY');

export interface AthleteProfileWithName {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  birthDate: string | null;
  gender: Gender | null;
  category: string | null;
}

export interface AthleteProfileRepository {
  findById(id: string): Promise<AthleteProfile | null>;
  findByUserId(userId: string): Promise<AthleteProfile | null>;
  findByIds(ids: readonly string[]): Promise<AthleteProfileWithName[]>;
  save(profile: AthleteProfile): Promise<void>;
}
