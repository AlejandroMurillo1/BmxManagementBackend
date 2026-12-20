import { randomUUID } from 'node:crypto';
import type { Clock } from '../../../../shared/domain/clock';
import { roundTo } from '../../../../shared/domain/rounding';
import { PhysicalErrors } from '../errors/physical.errors';
import { validateRecordedCalendarDate } from './recorded-date.validator';

const MAX_BODY_WEIGHT_KG = 250;
const MIN_HEIGHT_CM = 80;
const MAX_HEIGHT_CM = 250;
const MIN_BODY_FAT_PCT = 2;
const MAX_BODY_FAT_PCT = 60;
const MAX_EXTRA_METRICS_KEYS = 20;
const MAX_EXTRA_METRIC_KEY_LENGTH = 60;
const MAX_EXTRA_METRIC_STRING_LENGTH = 200;

export type ExtraMetricPrimitive = number | string | boolean | null;
export type ExtraMetricsMap = Readonly<Record<string, ExtraMetricPrimitive>>;

export interface BodyMeasurementProps {
  readonly id: string;
  readonly athleteId: string;
  readonly weightKg: number;
  readonly heightCm: number | null;
  readonly bodyFatPct: number | null;
  readonly extraMetrics: ExtraMetricsMap | null;
  readonly recordedAt: string;
  readonly recordedBy: string;
  readonly createdAt: Date;
}

export interface RecordBodyMeasurementInput {
  readonly athleteId: string;
  readonly weightKg: number;
  readonly heightCm?: number | null;
  readonly bodyFatPct?: number | null;
  readonly extraMetrics?: Record<string, ExtraMetricPrimitive> | null;
  readonly recordedAt: string;
  readonly recordedBy: string;
}

export class BodyMeasurement {
  private constructor(private readonly props: BodyMeasurementProps) {}

  static recordMeasurement(
    input: RecordBodyMeasurementInput,
    clock: Clock,
  ): BodyMeasurement {
    const validAthleteId = BodyMeasurement.requireNonBlank('athleteId', input.athleteId);
    const validRecordedBy = BodyMeasurement.requireNonBlank(
      'recordedBy',
      input.recordedBy,
    );

    if (
      !Number.isFinite(input.weightKg) ||
      input.weightKg <= 0 ||
      input.weightKg > MAX_BODY_WEIGHT_KG
    ) {
      throw PhysicalErrors.invalidMeasurement(
        'weightKg',
        `weightKg must be greater than 0 and at most ${MAX_BODY_WEIGHT_KG}`,
      );
    }

    const heightCm = input.heightCm ?? null;
    if (
      heightCm !== null &&
      (!Number.isFinite(heightCm) ||
        heightCm < MIN_HEIGHT_CM ||
        heightCm > MAX_HEIGHT_CM)
    ) {
      throw PhysicalErrors.invalidMeasurement(
        'heightCm',
        `heightCm must be between ${MIN_HEIGHT_CM} and ${MAX_HEIGHT_CM}`,
      );
    }

    const bodyFatPct = input.bodyFatPct ?? null;
    if (
      bodyFatPct !== null &&
      (!Number.isFinite(bodyFatPct) ||
        bodyFatPct < MIN_BODY_FAT_PCT ||
        bodyFatPct > MAX_BODY_FAT_PCT)
    ) {
      throw PhysicalErrors.invalidMeasurement(
        'bodyFatPct',
        `bodyFatPct must be between ${MIN_BODY_FAT_PCT} and ${MAX_BODY_FAT_PCT}`,
      );
    }

    const validatedExtraMetrics = BodyMeasurement.validateExtraMetrics(
      input.extraMetrics ?? null,
    );
    const validRecordedAt = validateRecordedCalendarDate(input.recordedAt, clock);

    return new BodyMeasurement({
      id: randomUUID(),
      athleteId: validAthleteId,
      weightKg: roundTo(input.weightKg, 2),
      heightCm: heightCm !== null ? roundTo(heightCm, 2) : null,
      bodyFatPct: bodyFatPct !== null ? roundTo(bodyFatPct, 2) : null,
      extraMetrics: validatedExtraMetrics,
      recordedAt: validRecordedAt,
      recordedBy: validRecordedBy,
      createdAt: new Date(clock.now().getTime()),
    });
  }

  static restore(props: BodyMeasurementProps): BodyMeasurement {
    return new BodyMeasurement({
      ...props,
      extraMetrics: props.extraMetrics ? Object.freeze({ ...props.extraMetrics }) : null,
      createdAt: new Date(props.createdAt.getTime()),
    });
  }

  get id(): string {
    return this.props.id;
  }

  get athleteId(): string {
    return this.props.athleteId;
  }

  get weightKg(): number {
    return this.props.weightKg;
  }

  get heightCm(): number | null {
    return this.props.heightCm;
  }

  get bodyFatPct(): number | null {
    return this.props.bodyFatPct;
  }

  get extraMetrics(): ExtraMetricsMap | null {
    return this.props.extraMetrics;
  }

  get recordedAt(): string {
    return this.props.recordedAt;
  }

  get recordedBy(): string {
    return this.props.recordedBy;
  }

  get createdAt(): Date {
    return new Date(this.props.createdAt.getTime());
  }

  toSnapshot(): BodyMeasurementProps {
    return {
      ...this.props,
      createdAt: this.createdAt,
    };
  }

  private static requireNonBlank(field: string, value: string): string {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      throw PhysicalErrors.invalidMeasurement(field, `${field} cannot be blank`);
    }
    return trimmed;
  }

  private static validateExtraMetrics(
    extraMetrics: unknown,
  ): ExtraMetricsMap | null {
    if (extraMetrics === null) {
      return null;
    }

    if (
      typeof extraMetrics !== 'object' ||
      Array.isArray(extraMetrics) ||
      Object.getPrototypeOf(extraMetrics) !== Object.prototype
    ) {
      throw PhysicalErrors.invalidExtraMetrics();
    }

    const entries = Object.entries(extraMetrics as Record<string, unknown>);
    if (entries.length > MAX_EXTRA_METRICS_KEYS) {
      throw PhysicalErrors.invalidExtraMetrics(
        `extraMetrics cannot contain more than ${MAX_EXTRA_METRICS_KEYS} keys`,
      );
    }

    const normalized: Record<string, ExtraMetricPrimitive> = {};
    for (const [rawKey, val] of entries) {
      const key = rawKey.trim();
      if (key.length === 0 || key.length > MAX_EXTRA_METRIC_KEY_LENGTH) {
        throw PhysicalErrors.invalidExtraMetrics();
      }

      if (val === null || typeof val === 'boolean') {
        normalized[key] = val;
      } else if (typeof val === 'number' && Number.isFinite(val)) {
        normalized[key] = val;
      } else if (
        typeof val === 'string' &&
        val.length <= MAX_EXTRA_METRIC_STRING_LENGTH
      ) {
        normalized[key] = val;
      } else {
        throw PhysicalErrors.invalidExtraMetrics();
      }
    }

    return Object.freeze(normalized);
  }
}
