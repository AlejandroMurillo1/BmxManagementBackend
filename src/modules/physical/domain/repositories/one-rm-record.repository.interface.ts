import type { OneRmRecord } from '../entities/one-rm-record.entity';

export const ONE_RM_RECORD_REPOSITORY = Symbol('ONE_RM_RECORD_REPOSITORY');

export interface ListAthleteOneRmFilter {
  readonly exerciseId?: string;
  readonly from?: string;
  readonly to?: string;
  readonly verifiedOnly?: boolean;
}

export interface OneRmPaginationPage {
  readonly limit: number;
  readonly offset: number;
}

export interface OneRmRecordRepository {
  findById(id: string): Promise<OneRmRecord | null>;
  listByAthlete(
    athleteId: string,
    filter: ListAthleteOneRmFilter,
    page: OneRmPaginationPage,
  ): Promise<{ items: OneRmRecord[]; total: number }>;
  findLatestPerExercise(athleteId: string): Promise<OneRmRecord[]>;
  save(record: OneRmRecord): Promise<void>;
}
