import { randomUUID } from 'node:crypto';
import type { Clock } from '../../../../shared/domain/clock';
import type { Visibility } from '../../../../shared/domain/visibility.enum';
import { TimetrialsErrors } from '../errors/timetrials.errors';
import type { RecordedBikeSnapshot } from '../value-objects/recorded-bike-snapshot';
import type { SplitEntry } from '../value-objects/split-entry';

const MAX_SPLITS_COUNT = 10;
const MAX_SPLIT_LABEL_LENGTH = 40;
const MAX_INVALIDATION_REASON_LENGTH = 255;

export interface TimeTrialRoundProps {
  readonly id: string;
  readonly blockId: string;
  readonly athleteId: string;
  readonly roundNumber: number;
  readonly timeMs: number;
  readonly reactionTimeMs: number | null;
  readonly restSeconds: number | null;
  readonly splits: readonly SplitEntry[] | null;
  readonly bikeSetupId: string | null;
  readonly bikeSnapshot: RecordedBikeSnapshot;
  readonly isValid: boolean;
  readonly invalidationReason: string | null;
  readonly visibility: Visibility;
  readonly recordedAt: Date;
  readonly recordedBy: string;
}

export interface RecordOnlineRoundInput {
  readonly blockId: string;
  readonly athleteId: string;
  readonly roundNumber: number;
  readonly timeMs: number;
  readonly reactionTimeMs?: number | null;
  readonly restSeconds?: number | null;
  readonly splits?: readonly SplitEntry[] | null;
  readonly bikeSetupId: string | null;
  readonly bikeSnapshot: RecordedBikeSnapshot;
  readonly visibility: Visibility;
  readonly recordedAt?: Date;
  readonly recordedBy: string;
}

function freezeBikeSnapshot(snapshot: RecordedBikeSnapshot): RecordedBikeSnapshot {
  return Object.freeze({
    ...snapshot,
    rearTire: Object.freeze({ ...snapshot.rearTire }),
    frontTire: snapshot.frontTire ? Object.freeze({ ...snapshot.frontTire }) : null,
    computedGearing: Object.freeze({ ...snapshot.computedGearing }),
  });
}

export class TimeTrialRound {
  private constructor(private props: TimeTrialRoundProps) {}

  static recordOnlineRound(input: RecordOnlineRoundInput, clock: Clock): TimeTrialRound {
    const validBlockId = TimeTrialRound.requireNonBlank('blockId', input.blockId);
    const validAthleteId = TimeTrialRound.requireNonBlank('athleteId', input.athleteId);
    const validRecordedBy = TimeTrialRound.requireNonBlank(
      'recordedBy',
      input.recordedBy,
    );

    if (
      !Number.isFinite(input.roundNumber) ||
      !Number.isInteger(input.roundNumber) ||
      input.roundNumber < 1
    ) {
      throw TimetrialsErrors.invalidRound(
        'roundNumber',
        'roundNumber must be an integer greater than or equal to 1',
      );
    }

    if (
      !Number.isFinite(input.timeMs) ||
      !Number.isInteger(input.timeMs) ||
      input.timeMs <= 0
    ) {
      throw TimetrialsErrors.invalidTimeMs();
    }

    const reactionTimeMs = input.reactionTimeMs ?? null;
    if (
      reactionTimeMs !== null &&
      (!Number.isFinite(reactionTimeMs) ||
        !Number.isInteger(reactionTimeMs) ||
        reactionTimeMs <= 0)
    ) {
      throw TimetrialsErrors.invalidRound(
        'reactionTimeMs',
        'reactionTimeMs must be a positive integer when provided',
      );
    }

    const restSeconds = input.restSeconds ?? null;
    if (
      restSeconds !== null &&
      (!Number.isFinite(restSeconds) ||
        !Number.isInteger(restSeconds) ||
        restSeconds < 0)
    ) {
      throw TimetrialsErrors.invalidRound(
        'restSeconds',
        'restSeconds must be a non-negative integer when provided',
      );
    }

    const validatedSplits = TimeTrialRound.validateSplits(
      input.splits ?? null,
      input.timeMs,
    );

    const validBikeSetupId =
      input.bikeSetupId !== null
        ? TimeTrialRound.requireNonBlank('bikeSetupId', input.bikeSetupId)
        : null;

    const recordedAtDate = input.recordedAt
      ? new Date(input.recordedAt.getTime())
      : new Date(clock.now().getTime());
    if (Number.isNaN(recordedAtDate.getTime())) {
      throw TimetrialsErrors.invalidRound(
        'recordedAt',
        'recordedAt must be a valid timestamp',
      );
    }

    return new TimeTrialRound({
      id: randomUUID(),
      blockId: validBlockId,
      athleteId: validAthleteId,
      roundNumber: input.roundNumber,
      timeMs: input.timeMs,
      reactionTimeMs,
      restSeconds,
      splits: validatedSplits,
      bikeSetupId: validBikeSetupId,
      bikeSnapshot: freezeBikeSnapshot(input.bikeSnapshot),
      isValid: true,
      invalidationReason: null,
      visibility: input.visibility,
      recordedAt: recordedAtDate,
      recordedBy: validRecordedBy,
    });
  }

  static restore(props: TimeTrialRoundProps): TimeTrialRound {
    return new TimeTrialRound({
      ...props,
      splits: props.splits
        ? Object.freeze(props.splits.map((s) => Object.freeze({ ...s })))
        : null,
      bikeSnapshot: freezeBikeSnapshot(props.bikeSnapshot),
      recordedAt: new Date(props.recordedAt.getTime()),
    });
  }

  get id(): string {
    return this.props.id;
  }

  get blockId(): string {
    return this.props.blockId;
  }

  get athleteId(): string {
    return this.props.athleteId;
  }

  get roundNumber(): number {
    return this.props.roundNumber;
  }

  get timeMs(): number {
    return this.props.timeMs;
  }

  get reactionTimeMs(): number | null {
    return this.props.reactionTimeMs;
  }

  get restSeconds(): number | null {
    return this.props.restSeconds;
  }

  get splits(): readonly SplitEntry[] | null {
    return this.props.splits ? this.props.splits.map((s) => ({ ...s })) : null;
  }

  get bikeSetupId(): string | null {
    return this.props.bikeSetupId;
  }

  get bikeSnapshot(): RecordedBikeSnapshot {
    return this.props.bikeSnapshot;
  }

  get isValid(): boolean {
    return this.props.isValid;
  }

  get invalidationReason(): string | null {
    return this.props.invalidationReason;
  }

  get visibility(): Visibility {
    return this.props.visibility;
  }

  get recordedAt(): Date {
    return new Date(this.props.recordedAt.getTime());
  }

  get recordedBy(): string {
    return this.props.recordedBy;
  }

  invalidateRound(reason: string): void {
    if (!this.props.isValid) {
      throw TimetrialsErrors.roundAlreadyInvalidated();
    }

    const trimmedReason = reason.trim();
    if (
      trimmedReason.length === 0 ||
      trimmedReason.length > MAX_INVALIDATION_REASON_LENGTH
    ) {
      throw TimetrialsErrors.invalidInvalidationReason();
    }

    this.props = {
      ...this.props,
      isValid: false,
      invalidationReason: trimmedReason,
    };
  }

  toSnapshot(): TimeTrialRoundProps {
    return {
      ...this.props,
      splits: this.splits,
      recordedAt: this.recordedAt,
    };
  }

  private static requireNonBlank(field: string, value: string): string {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      throw TimetrialsErrors.invalidRound(field, `${field} cannot be blank`);
    }
    return trimmed;
  }

  private static validateSplits(
    splits: readonly SplitEntry[] | null,
    roundTimeMs: number,
  ): readonly SplitEntry[] | null {
    if (splits === null) {
      return null;
    }

    if (splits.length === 0 || splits.length > MAX_SPLITS_COUNT) {
      throw TimetrialsErrors.invalidSplits();
    }

    const normalized: SplitEntry[] = [];
    let previousTimeMs = 0;

    for (const split of splits) {
      const label = split.label.trim();
      if (label.length === 0 || label.length > MAX_SPLIT_LABEL_LENGTH) {
        throw TimetrialsErrors.invalidSplits(
          `Each split label must be between 1 and ${MAX_SPLIT_LABEL_LENGTH} non-blank characters`,
        );
      }

      if (
        !Number.isFinite(split.timeMs) ||
        !Number.isInteger(split.timeMs) ||
        split.timeMs <= 0 ||
        split.timeMs <= previousTimeMs ||
        split.timeMs > roundTimeMs
      ) {
        throw TimetrialsErrors.invalidSplits();
      }

      previousTimeMs = split.timeMs;
      normalized.push(Object.freeze({ label, timeMs: split.timeMs }));
    }

    return Object.freeze(normalized);
  }
}
