import type { Visibility } from '../../../shared/domain/visibility.enum';
import type { SessionStatus } from '../domain/enums/session-status.enum';
import type { SessionType } from '../domain/enums/session-type.enum';

export interface SessionContext {
  readonly id: string;
  readonly organizationId: string | null;
  readonly cycleId: string | null;
  readonly trackId: string | null;
  readonly visibility: Visibility;
  readonly status: SessionStatus;
  readonly sessionType: SessionType;
  readonly scheduledAt: Date;
  readonly durationMinutes: number | null;
  readonly createdBy: string;
}

export interface TrainingActor {
  readonly userId: string;
  readonly athleteProfileId: string | null;
}
