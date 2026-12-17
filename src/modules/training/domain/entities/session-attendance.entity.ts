import { randomUUID } from 'node:crypto';
import type { Clock } from '../../../../shared/domain/clock';
import { ActualAttendanceStatus } from '../enums/actual-attendance-status.enum';
import { RsvpStatus } from '../enums/rsvp-status.enum';
import { TrainingErrors } from '../errors/training.errors';

export interface SessionAttendanceProps {
  id: string;
  sessionId: string;
  athleteId: string;
  rsvpStatus: RsvpStatus;
  rsvpAt: Date | null;
  actualStatus: ActualAttendanceStatus | null;
  rpeFatigue: number | null;
  athleteNotes: string | null;
  confirmedBy: string | null;
  updatedAt: Date;
}

const MIN_RPE = 1;
const MAX_RPE = 10;
const MAX_ATHLETE_NOTES_LENGTH = 1000;

export class SessionAttendance {
  private constructor(private props: SessionAttendanceProps) {}

  static createPending(
    sessionId: string,
    athleteId: string,
    clock: Clock,
  ): SessionAttendance {
    const validSessionId = SessionAttendance.requireNonBlank('sessionId', sessionId);
    const validAthleteId = SessionAttendance.requireNonBlank('athleteId', athleteId);
    const now = clock.now();

    return new SessionAttendance({
      id: randomUUID(),
      sessionId: validSessionId,
      athleteId: validAthleteId,
      rsvpStatus: RsvpStatus.PENDING,
      rsvpAt: null,
      actualStatus: null,
      rpeFatigue: null,
      athleteNotes: null,
      confirmedBy: null,
      updatedAt: new Date(now.getTime()),
    });
  }

  static createAutonomousPresent(
    sessionId: string,
    athleteId: string,
    creatorUserId: string,
    clock: Clock,
  ): SessionAttendance {
    const validSessionId = SessionAttendance.requireNonBlank('sessionId', sessionId);
    const validAthleteId = SessionAttendance.requireNonBlank('athleteId', athleteId);
    const validCreatorId = SessionAttendance.requireNonBlank('confirmedBy', creatorUserId);
    const now = clock.now();

    return new SessionAttendance({
      id: randomUUID(),
      sessionId: validSessionId,
      athleteId: validAthleteId,
      rsvpStatus: RsvpStatus.GOING,
      rsvpAt: new Date(now.getTime()),
      actualStatus: ActualAttendanceStatus.PRESENT,
      rpeFatigue: null,
      athleteNotes: null,
      confirmedBy: validCreatorId,
      updatedAt: new Date(now.getTime()),
    });
  }

  static restore(props: SessionAttendanceProps): SessionAttendance {
    return new SessionAttendance({
      ...props,
      rsvpAt: props.rsvpAt ? new Date(props.rsvpAt.getTime()) : null,
      updatedAt: new Date(props.updatedAt.getTime()),
    });
  }

  get id(): string {
    return this.props.id;
  }

  get sessionId(): string {
    return this.props.sessionId;
  }

  get athleteId(): string {
    return this.props.athleteId;
  }

  get rsvpStatus(): RsvpStatus {
    return this.props.rsvpStatus;
  }

  get rsvpAt(): Date | null {
    return this.props.rsvpAt ? new Date(this.props.rsvpAt.getTime()) : null;
  }

  get actualStatus(): ActualAttendanceStatus | null {
    return this.props.actualStatus;
  }

  get rpeFatigue(): number | null {
    return this.props.rpeFatigue;
  }

  get athleteNotes(): string | null {
    return this.props.athleteNotes;
  }

  get confirmedBy(): string | null {
    return this.props.confirmedBy;
  }

  get updatedAt(): Date {
    return new Date(this.props.updatedAt.getTime());
  }

  recordRsvp(status: RsvpStatus.GOING | RsvpStatus.NOT_GOING, clock: Clock): void {
    const now = clock.now();
    this.props = {
      ...this.props,
      rsvpStatus: status,
      rsvpAt: new Date(now.getTime()),
      updatedAt: new Date(now.getTime()),
    };
  }

  confirmActualAttendance(
    actualStatus: ActualAttendanceStatus,
    confirmedByUserId: string,
    clock: Clock,
  ): void {
    const validConfirmedBy = SessionAttendance.requireNonBlank(
      'confirmedBy',
      confirmedByUserId,
    );
    const now = clock.now();

    this.props = {
      ...this.props,
      actualStatus,
      confirmedBy: validConfirmedBy,
      rpeFatigue:
        actualStatus === ActualAttendanceStatus.PRESENT ? this.props.rpeFatigue : null,
      updatedAt: new Date(now.getTime()),
    };
  }

  recordPerceivedFatigue(
    rpeFatigue: number,
    athleteNotes: string | null,
    clock: Clock,
  ): void {
    if (this.props.actualStatus !== ActualAttendanceStatus.PRESENT) {
      throw TrainingErrors.attendanceNotPresent();
    }

    if (
      !Number.isFinite(rpeFatigue) ||
      !Number.isInteger(rpeFatigue) ||
      rpeFatigue < MIN_RPE ||
      rpeFatigue > MAX_RPE
    ) {
      throw TrainingErrors.invalidRpe();
    }

    let normalizedNotes: string | null = null;
    if (athleteNotes !== null) {
      const trimmed = athleteNotes.trim();
      if (trimmed.length > MAX_ATHLETE_NOTES_LENGTH) {
        throw TrainingErrors.invalidAttendanceNotes();
      }
      normalizedNotes = trimmed.length === 0 ? null : trimmed;
    }

    this.props = {
      ...this.props,
      rpeFatigue,
      athleteNotes: normalizedNotes,
      updatedAt: new Date(clock.now().getTime()),
    };
  }

  toSnapshot(): SessionAttendanceProps {
    return {
      ...this.props,
      rsvpAt: this.rsvpAt,
      updatedAt: this.updatedAt,
    };
  }

  private static requireNonBlank(field: string, value: string): string {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      throw TrainingErrors.invalidSession(field, `${field} cannot be blank`);
    }
    return trimmed;
  }
}
