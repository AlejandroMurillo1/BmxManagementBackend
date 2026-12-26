import type { Visibility } from '../../../../shared/domain/visibility.enum';
import type { SessionStatus } from '../../domain/enums/session-status.enum';
import type { SessionType } from '../../domain/enums/session-type.enum';
import type { AttendanceView } from './attendance.view';

export interface TrainingSessionSummaryView {
  readonly id: string;
  readonly organizationId: string | null;
  readonly cycleId: string | null;
  readonly trackId: string | null;
  readonly title: string;
  readonly sessionType: SessionType;
  readonly scheduledAt: Date;
  readonly durationMinutes: number | null;
  readonly visibility: Visibility;
  readonly status: SessionStatus;
  readonly planNotes: string | null;
  readonly coachSummary: string | null;
  readonly createdBy: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface TrainingSessionDetailView extends TrainingSessionSummaryView {
  readonly attendances: AttendanceView[];
}
