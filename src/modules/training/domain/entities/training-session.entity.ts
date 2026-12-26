import { randomUUID } from 'node:crypto';
import type { Clock } from '../../../../shared/domain/clock';
import { Visibility } from '../../../../shared/domain/visibility.enum';
import { SessionStatus } from '../enums/session-status.enum';
import type { SessionType } from '../enums/session-type.enum';
import { TrainingErrors } from '../errors/training.errors';

export interface TrainingSessionProps {
  id: string;
  organizationId: string | null;
  cycleId: string | null;
  trackId: string | null;
  title: string;
  sessionType: SessionType;
  scheduledAt: Date;
  durationMinutes: number | null;
  visibility: Visibility;
  status: SessionStatus;
  planNotes: string | null;
  coachSummary: string | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateOrganizationSessionInput {
  organizationId: string;
  cycleId?: string | null;
  trackId?: string | null;
  title: string;
  sessionType: SessionType;
  scheduledAt: Date;
  durationMinutes?: number | null;
  visibility?: Visibility;
  planNotes?: string | null;
  createdBy: string;
}

export interface CreateAutonomousSessionInput {
  cycleId?: string | null;
  trackId?: string | null;
  title: string;
  sessionType: SessionType;
  scheduledAt: Date;
  durationMinutes?: number | null;
  planNotes?: string | null;
  createdBy: string;
}

export interface UpdateTrainingSessionPatch {
  title?: string;
  sessionType?: SessionType;
  scheduledAt?: Date;
  durationMinutes?: number | null;
  visibility?: Visibility;
  cycleId?: string | null;
  trackId?: string | null;
  planNotes?: string | null;
  coachSummary?: string | null;
}

const MAX_TITLE_LENGTH = 150;
const MIN_DURATION_MINUTES = 1;
const MAX_DURATION_MINUTES = 600;

const ALLOWED_STATUS_TRANSITIONS: Readonly<
  Record<SessionStatus, ReadonlySet<SessionStatus>>
> = {
  [SessionStatus.SCHEDULED]: new Set([
    SessionStatus.IN_PROGRESS,
    SessionStatus.COMPLETED,
    SessionStatus.CANCELLED,
  ]),
  [SessionStatus.IN_PROGRESS]: new Set([
    SessionStatus.COMPLETED,
    SessionStatus.CANCELLED,
  ]),
  [SessionStatus.COMPLETED]: new Set(),
  [SessionStatus.CANCELLED]: new Set(),
};

const COMPLETED_EDITABLE_KEYS: ReadonlySet<string> = new Set([
  'coachSummary',
  'durationMinutes',
]);

export class TrainingSession {
  private constructor(private props: TrainingSessionProps) {}

  static createForOrganization(
    input: CreateOrganizationSessionInput,
    clock: Clock,
  ): TrainingSession {
    const organizationId = input.organizationId.trim();
    if (organizationId.length === 0) {
      throw TrainingErrors.invalidSession(
        'organizationId',
        'organizationId cannot be blank',
      );
    }

    const createdBy = TrainingSession.validateCreatedBy(input.createdBy);
    const validated = TrainingSession.validateCoreFields({
      title: input.title,
      sessionType: input.sessionType,
      scheduledAt: input.scheduledAt,
      durationMinutes: input.durationMinutes ?? null,
      visibility: input.visibility ?? Visibility.ORGANIZATION,
      cycleId: input.cycleId ?? null,
      trackId: input.trackId ?? null,
      planNotes: input.planNotes ?? null,
      coachSummary: null,
      isAutonomous: false,
    });

    const now = clock.now();
    return new TrainingSession({
      id: randomUUID(),
      organizationId,
      ...validated,
      status: SessionStatus.SCHEDULED,
      createdBy,
      createdAt: new Date(now.getTime()),
      updatedAt: new Date(now.getTime()),
    });
  }

  static createAutonomous(
    input: CreateAutonomousSessionInput,
    clock: Clock,
  ): TrainingSession {
    const createdBy = TrainingSession.validateCreatedBy(input.createdBy);
    const validated = TrainingSession.validateCoreFields({
      title: input.title,
      sessionType: input.sessionType,
      scheduledAt: input.scheduledAt,
      durationMinutes: input.durationMinutes ?? null,
      visibility: Visibility.PRIVATE,
      cycleId: input.cycleId ?? null,
      trackId: input.trackId ?? null,
      planNotes: input.planNotes ?? null,
      coachSummary: null,
      isAutonomous: true,
    });

    const now = clock.now();
    return new TrainingSession({
      id: randomUUID(),
      organizationId: null,
      ...validated,
      status: SessionStatus.SCHEDULED,
      createdBy,
      createdAt: new Date(now.getTime()),
      updatedAt: new Date(now.getTime()),
    });
  }

  static restore(props: TrainingSessionProps): TrainingSession {
    if (props.organizationId === null && props.visibility !== Visibility.PRIVATE) {
      throw TrainingErrors.autonomousSessionMustBePrivate();
    }

    return new TrainingSession({
      ...props,
      scheduledAt: new Date(props.scheduledAt.getTime()),
      createdAt: new Date(props.createdAt.getTime()),
      updatedAt: new Date(props.updatedAt.getTime()),
    });
  }

  get id(): string {
    return this.props.id;
  }

  get organizationId(): string | null {
    return this.props.organizationId;
  }

  get cycleId(): string | null {
    return this.props.cycleId;
  }

  get trackId(): string | null {
    return this.props.trackId;
  }

  get title(): string {
    return this.props.title;
  }

  get sessionType(): SessionType {
    return this.props.sessionType;
  }

  get scheduledAt(): Date {
    return new Date(this.props.scheduledAt.getTime());
  }

  get durationMinutes(): number | null {
    return this.props.durationMinutes;
  }

  get visibility(): Visibility {
    return this.props.visibility;
  }

  get status(): SessionStatus {
    return this.props.status;
  }

  get planNotes(): string | null {
    return this.props.planNotes;
  }

  get coachSummary(): string | null {
    return this.props.coachSummary;
  }

  get createdBy(): string {
    return this.props.createdBy;
  }

  get createdAt(): Date {
    return new Date(this.props.createdAt.getTime());
  }

  get updatedAt(): Date {
    return new Date(this.props.updatedAt.getTime());
  }

  isAutonomous(): boolean {
    return this.props.organizationId === null;
  }

  changeStatus(next: SessionStatus, clock: Clock): void {
    const allowed = ALLOWED_STATUS_TRANSITIONS[this.props.status];
    if (!allowed.has(next)) {
      throw TrainingErrors.invalidStatusTransition(this.props.status, next);
    }

    this.props = {
      ...this.props,
      status: next,
      updatedAt: new Date(clock.now().getTime()),
    };
  }

  update(patch: UpdateTrainingSessionPatch, clock: Clock): void {
    const definedKeys = Object.entries(patch)
      .filter(([, value]) => value !== undefined)
      .map(([key]) => key);

    if (this.props.status === SessionStatus.CANCELLED) {
      throw TrainingErrors.sessionNotEditable('Cancelled sessions cannot be edited');
    }

    if (this.props.status === SessionStatus.COMPLETED) {
      const hasDisallowedField = definedKeys.some(
        (key) => !COMPLETED_EDITABLE_KEYS.has(key),
      );
      if (hasDisallowedField) {
        throw TrainingErrors.sessionNotEditable(
          'Only coachSummary and durationMinutes can be edited on completed sessions',
        );
      }
    }

    const validated = TrainingSession.validateCoreFields({
      title: patch.title !== undefined ? patch.title : this.props.title,
      sessionType:
        patch.sessionType !== undefined ? patch.sessionType : this.props.sessionType,
      scheduledAt:
        patch.scheduledAt !== undefined ? patch.scheduledAt : this.props.scheduledAt,
      durationMinutes:
        patch.durationMinutes !== undefined
          ? patch.durationMinutes
          : this.props.durationMinutes,
      visibility:
        patch.visibility !== undefined ? patch.visibility : this.props.visibility,
      cycleId: patch.cycleId !== undefined ? patch.cycleId : this.props.cycleId,
      trackId: patch.trackId !== undefined ? patch.trackId : this.props.trackId,
      planNotes: patch.planNotes !== undefined ? patch.planNotes : this.props.planNotes,
      coachSummary:
        patch.coachSummary !== undefined ? patch.coachSummary : this.props.coachSummary,
      isAutonomous: this.isAutonomous(),
    });

    this.props = {
      ...this.props,
      ...validated,
      updatedAt: new Date(clock.now().getTime()),
    };
  }

  toSnapshot(): TrainingSessionProps {
    return {
      ...this.props,
      scheduledAt: this.scheduledAt,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  private static validateCreatedBy(createdBy: string): string {
    const trimmed = createdBy.trim();
    if (trimmed.length === 0) {
      throw TrainingErrors.invalidSession('createdBy', 'createdBy cannot be blank');
    }
    return trimmed;
  }

  private static validateCoreFields(candidate: {
    title: string;
    sessionType: SessionType;
    scheduledAt: Date;
    durationMinutes: number | null;
    visibility: Visibility;
    cycleId: string | null;
    trackId: string | null;
    planNotes: string | null;
    coachSummary: string | null;
    isAutonomous: boolean;
  }): Omit<
    TrainingSessionProps,
    'id' | 'organizationId' | 'status' | 'createdBy' | 'createdAt' | 'updatedAt'
  > {
    if (candidate.isAutonomous && candidate.visibility !== Visibility.PRIVATE) {
      throw TrainingErrors.autonomousSessionMustBePrivate();
    }

    const title = candidate.title.trim();
    if (title.length === 0 || title.length > MAX_TITLE_LENGTH) {
      throw TrainingErrors.invalidSession(
        'title',
        `Session title must be between 1 and ${MAX_TITLE_LENGTH} characters`,
      );
    }

    if (
      !(candidate.scheduledAt instanceof Date) ||
      Number.isNaN(candidate.scheduledAt.getTime())
    ) {
      throw TrainingErrors.invalidSession(
        'scheduledAt',
        'scheduledAt must be a valid Date',
      );
    }

    if (candidate.durationMinutes !== null) {
      if (
        !Number.isFinite(candidate.durationMinutes) ||
        !Number.isInteger(candidate.durationMinutes) ||
        candidate.durationMinutes < MIN_DURATION_MINUTES ||
        candidate.durationMinutes > MAX_DURATION_MINUTES
      ) {
        throw TrainingErrors.invalidSession(
          'durationMinutes',
          `durationMinutes must be an integer between ${MIN_DURATION_MINUTES} and ${MAX_DURATION_MINUTES}`,
        );
      }
    }

    return {
      cycleId: candidate.cycleId,
      trackId: candidate.trackId,
      title,
      sessionType: candidate.sessionType,
      scheduledAt: new Date(candidate.scheduledAt.getTime()),
      durationMinutes: candidate.durationMinutes,
      visibility: candidate.visibility,
      planNotes: TrainingSession.normalizeNullableText(candidate.planNotes),
      coachSummary: TrainingSession.normalizeNullableText(candidate.coachSummary),
    };
  }

  private static normalizeNullableText(value: string | null): string | null {
    if (value === null) {
      return null;
    }
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  }
}
