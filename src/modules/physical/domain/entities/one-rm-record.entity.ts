import { randomUUID } from 'node:crypto';
import type { Clock } from '../../../../shared/domain/clock';
import { roundTo } from '../../../../shared/domain/rounding';
import type { MeasurementMethod } from '../enums/measurement-method.enum';
import { PhysicalErrors } from '../errors/physical.errors';
import { validateRecordedCalendarDate } from './recorded-date.validator';

const MAX_ONE_RM_WEIGHT_KG = 500;
const MAX_NOTES_LENGTH = 1000;

export interface OneRmRecordProps {
  readonly id: string;
  readonly athleteId: string;
  readonly exerciseId: string;
  readonly weightKg: number;
  readonly measurementMethod: MeasurementMethod;
  readonly isVerified: boolean;
  readonly recordedAt: string;
  readonly recordedBy: string;
  readonly notes: string | null;
  readonly createdAt: Date;
}

export interface RecordStrengthTestInput {
  readonly athleteId: string;
  readonly exerciseId: string;
  readonly weightKg: number;
  readonly measurementMethod: MeasurementMethod;
  readonly isVerified: boolean;
  readonly recordedAt: string;
  readonly recordedBy: string;
  readonly notes?: string | null;
}

export class OneRmRecord {
  private constructor(private readonly props: OneRmRecordProps) {}

  static recordStrengthTest(
    input: RecordStrengthTestInput,
    clock: Clock,
  ): OneRmRecord {
    const validAthleteId = OneRmRecord.requireNonBlank('athleteId', input.athleteId);
    const validExerciseId = OneRmRecord.requireNonBlank('exerciseId', input.exerciseId);
    const validRecordedBy = OneRmRecord.requireNonBlank('recordedBy', input.recordedBy);

    if (
      !Number.isFinite(input.weightKg) ||
      input.weightKg <= 0 ||
      input.weightKg > MAX_ONE_RM_WEIGHT_KG
    ) {
      throw PhysicalErrors.invalidWeight(
        'weightKg',
        `weightKg must be greater than 0 and at most ${MAX_ONE_RM_WEIGHT_KG}`,
      );
    }

    const validRecordedAt = validateRecordedCalendarDate(input.recordedAt, clock);
    const normalizedNotes = OneRmRecord.normalizeNotes(input.notes ?? null);

    return new OneRmRecord({
      id: randomUUID(),
      athleteId: validAthleteId,
      exerciseId: validExerciseId,
      weightKg: roundTo(input.weightKg, 2),
      measurementMethod: input.measurementMethod,
      isVerified: input.isVerified,
      recordedAt: validRecordedAt,
      recordedBy: validRecordedBy,
      notes: normalizedNotes,
      createdAt: new Date(clock.now().getTime()),
    });
  }

  static restore(props: OneRmRecordProps): OneRmRecord {
    return new OneRmRecord({
      ...props,
      createdAt: new Date(props.createdAt.getTime()),
    });
  }

  get id(): string {
    return this.props.id;
  }

  get athleteId(): string {
    return this.props.athleteId;
  }

  get exerciseId(): string {
    return this.props.exerciseId;
  }

  get weightKg(): number {
    return this.props.weightKg;
  }

  get measurementMethod(): MeasurementMethod {
    return this.props.measurementMethod;
  }

  get isVerified(): boolean {
    return this.props.isVerified;
  }

  get recordedAt(): string {
    return this.props.recordedAt;
  }

  get recordedBy(): string {
    return this.props.recordedBy;
  }

  get notes(): string | null {
    return this.props.notes;
  }

  get createdAt(): Date {
    return new Date(this.props.createdAt.getTime());
  }

  toSnapshot(): OneRmRecordProps {
    return {
      ...this.props,
      createdAt: this.createdAt,
    };
  }

  private static requireNonBlank(field: string, value: string): string {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      throw PhysicalErrors.invalidWeight(field, `${field} cannot be blank`);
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
    if (trimmed.length > MAX_NOTES_LENGTH) {
      throw PhysicalErrors.invalidWeight(
        'notes',
        `notes must be at most ${MAX_NOTES_LENGTH} characters`,
      );
    }
    return trimmed;
  }
}
