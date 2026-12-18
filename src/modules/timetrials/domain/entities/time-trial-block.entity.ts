import { randomUUID } from 'node:crypto';
import type { Clock } from '../../../../shared/domain/clock';
import type { TimingMethod } from '../enums/timing-method.enum';
import type { TrackCondition } from '../enums/track-condition.enum';
import type { WindCondition } from '../enums/wind-condition.enum';
import { TimetrialsErrors } from '../errors/timetrials.errors';

const MAX_BLOCK_NOTES_LENGTH = 2000;

export interface TimeTrialBlockProps {
  readonly id: string;
  readonly sessionId: string;
  readonly testTypeId: string;
  readonly trackCondition: TrackCondition;
  readonly windCondition: WindCondition | null;
  readonly timingMethod: TimingMethod;
  readonly hasRivals: boolean;
  readonly notes: string | null;
  readonly createdBy: string;
  readonly createdAt: Date;
}

export interface CreateTimeTrialBlockInput {
  readonly sessionId: string;
  readonly testTypeId: string;
  readonly trackCondition: TrackCondition;
  readonly windCondition?: WindCondition | null;
  readonly timingMethod: TimingMethod;
  readonly hasRivals?: boolean;
  readonly notes?: string | null;
  readonly createdBy: string;
}

export class TimeTrialBlock {
  private constructor(private readonly props: TimeTrialBlockProps) {}

  static createForSession(input: CreateTimeTrialBlockInput, clock: Clock): TimeTrialBlock {
    const validSessionId = TimeTrialBlock.requireNonBlank('sessionId', input.sessionId);
    const validTestTypeId = TimeTrialBlock.requireNonBlank('testTypeId', input.testTypeId);
    const validCreatedBy = TimeTrialBlock.requireNonBlank('createdBy', input.createdBy);
    const normalizedNotes = TimeTrialBlock.normalizeNotes(input.notes ?? null);

    return new TimeTrialBlock({
      id: randomUUID(),
      sessionId: validSessionId,
      testTypeId: validTestTypeId,
      trackCondition: input.trackCondition,
      windCondition: input.windCondition ?? null,
      timingMethod: input.timingMethod,
      hasRivals: input.hasRivals ?? false,
      notes: normalizedNotes,
      createdBy: validCreatedBy,
      createdAt: new Date(clock.now().getTime()),
    });
  }

  static restore(props: TimeTrialBlockProps): TimeTrialBlock {
    return new TimeTrialBlock({
      ...props,
      createdAt: new Date(props.createdAt.getTime()),
    });
  }

  get id(): string {
    return this.props.id;
  }

  get sessionId(): string {
    return this.props.sessionId;
  }

  get testTypeId(): string {
    return this.props.testTypeId;
  }

  get trackCondition(): TrackCondition {
    return this.props.trackCondition;
  }

  get windCondition(): WindCondition | null {
    return this.props.windCondition;
  }

  get timingMethod(): TimingMethod {
    return this.props.timingMethod;
  }

  get hasRivals(): boolean {
    return this.props.hasRivals;
  }

  get notes(): string | null {
    return this.props.notes;
  }

  get createdBy(): string {
    return this.props.createdBy;
  }

  get createdAt(): Date {
    return new Date(this.props.createdAt.getTime());
  }

  toSnapshot(): TimeTrialBlockProps {
    return {
      ...this.props,
      createdAt: this.createdAt,
    };
  }

  private static requireNonBlank(field: string, value: string): string {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      throw TimetrialsErrors.invalidTimeTrialBlock(field, `${field} cannot be blank`);
    }
    return trimmed;
  }

  private static normalizeNotes(notes: string | null): string | null {
    if (notes === null) {
      return null;
    }
    const trimmed = notes.trim();
    if (trimmed.length === 0) {
      return null;
    }
    if (trimmed.length > MAX_BLOCK_NOTES_LENGTH) {
      throw TimetrialsErrors.invalidTimeTrialBlock(
        'notes',
        `notes must be at most ${MAX_BLOCK_NOTES_LENGTH} characters`,
      );
    }
    return trimmed;
  }
}
