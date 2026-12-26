import type { TimeTrialRound } from '../entities/time-trial-round.entity';

export const TIME_TRIAL_ROUND_REPOSITORY = Symbol('TIME_TRIAL_ROUND_REPOSITORY');

export interface RoundVisibilityScopeFilter {
  readonly includePrivate: boolean;
  readonly allOrigins: boolean;
  readonly originOrganizationIds: readonly string[];
}

export interface ListAthleteRoundsFilter {
  readonly trackId?: string;
  readonly testTypeId?: string;
  readonly from?: Date;
  readonly to?: Date;
  readonly includeInvalid?: boolean;
  readonly visibilityScope: RoundVisibilityScopeFilter;
}

export interface RoundPaginationPage {
  readonly limit: number;
  readonly offset: number;
}

export interface TimeTrialRoundRepository {
  findById(id: string): Promise<TimeTrialRound | null>;
  findByIds(ids: readonly string[]): Promise<TimeTrialRound[]>;
  existsByBlockAthleteAndRoundNumber(
    blockId: string,
    athleteId: string,
    roundNumber: number,
  ): Promise<boolean>;
  listByBlock(blockId: string): Promise<TimeTrialRound[]>;
  listByBlocks(blockIds: readonly string[]): Promise<TimeTrialRound[]>;
  listByAthlete(
    athleteId: string,
    filter: ListAthleteRoundsFilter,
    page: RoundPaginationPage,
  ): Promise<{ items: TimeTrialRound[]; total: number }>;
  save(round: TimeTrialRound): Promise<void>;
  updateValidationState(round: TimeTrialRound): Promise<void>;
}
