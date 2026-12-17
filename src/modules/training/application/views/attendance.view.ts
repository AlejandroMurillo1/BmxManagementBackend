import type { ActualAttendanceStatus } from '../../domain/enums/actual-attendance-status.enum';
import type { RsvpStatus } from '../../domain/enums/rsvp-status.enum';

export interface AttendanceView {
  readonly id: string;
  readonly sessionId: string;
  readonly athleteId: string;
  readonly rsvpStatus: RsvpStatus;
  readonly rsvpAt: Date | null;
  readonly actualStatus: ActualAttendanceStatus | null;
  readonly rpeFatigue: number | null;
  readonly srpe: number | null;
  readonly athleteNotes: string | null;
  readonly confirmedBy: string | null;
  readonly updatedAt: Date;
}
