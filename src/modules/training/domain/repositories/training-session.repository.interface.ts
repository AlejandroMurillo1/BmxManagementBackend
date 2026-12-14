import type { TrainingSession } from '../entities/training-session.entity';
import type { SessionStatus } from '../enums/session-status.enum';

export const TRAINING_SESSION_REPOSITORY = Symbol('TRAINING_SESSION_REPOSITORY');

export interface ListTrainingSessionsFilter {
  readonly from?: Date;
  readonly to?: Date;
  readonly status?: SessionStatus;
}

export interface OrgSessionListViewer {
  readonly isStaff: boolean;
  readonly athleteProfileId: string | null;
}

export interface PaginationPage {
  readonly limit: number;
  readonly offset: number;
}

export interface TrainingSessionRepository {
  findById(id: string): Promise<TrainingSession | null>;
  findByIds(ids: readonly string[]): Promise<TrainingSession[]>;
  listForOrganization(
    organizationId: string,
    filter: ListTrainingSessionsFilter,
    page: PaginationPage,
    viewer: OrgSessionListViewer,
  ): Promise<{ items: TrainingSession[]; total: number }>;
  listForUser(
    userId: string,
    athleteProfileId: string | null,
    filter: ListTrainingSessionsFilter,
    page: PaginationPage,
  ): Promise<{ items: TrainingSession[]; total: number }>;
  save(session: TrainingSession): Promise<void>;
}
