import {
  BodyMeasurement,
  type BodyMeasurementProps,
} from '../domain/entities/body-measurement.entity';
import { Exercise, type ExerciseProps } from '../domain/entities/exercise.entity';
import {
  OneRmRecord,
  type OneRmRecordProps,
} from '../domain/entities/one-rm-record.entity';
import { ExerciseCategory } from '../domain/enums/exercise-category.enum';
import { MeasurementMethod } from '../domain/enums/measurement-method.enum';

const DEFAULT_CREATED_AT = new Date('2026-04-15T12:00:00.000Z');

export const SEEDED_EXERCISE_BACK_SQUAT_ID = '40000000-0000-4000-8000-000000000001';
export const SEEDED_EXERCISE_DEADLIFT_ID = '40000000-0000-4000-8000-000000000002';
export const SEEDED_EXERCISE_HIP_THRUST_ID = '40000000-0000-4000-8000-000000000003';
export const SEEDED_EXERCISE_POWER_CLEAN_ID = '40000000-0000-4000-8000-000000000004';
export const SEEDED_EXERCISE_BENCH_PRESS_ID = '40000000-0000-4000-8000-000000000005';

export function anExercise(overrides: Partial<ExerciseProps> = {}): Exercise {
  return Exercise.restore({
    id: SEEDED_EXERCISE_BACK_SQUAT_ID,
    organizationId: null,
    name: 'Sentadilla Trasera',
    category: ExerciseCategory.STRENGTH,
    isSystemDefault: true,
    ...overrides,
  });
}

export function aOneRmRecord(overrides: Partial<OneRmRecordProps> = {}): OneRmRecord {
  return OneRmRecord.restore({
    id: '51000000-0000-4000-8000-000000000001',
    athleteId: '550e8400-e29b-41d4-a716-446655440011',
    exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
    weightKg: 140,
    measurementMethod: MeasurementMethod.ENCODER,
    isVerified: true,
    recordedAt: '2026-04-15',
    recordedBy: '550e8400-e29b-41d4-a716-446655440001',
    notes: null,
    createdAt: DEFAULT_CREATED_AT,
    ...overrides,
  });
}

export function aBodyMeasurement(
  overrides: Partial<BodyMeasurementProps> = {},
): BodyMeasurement {
  return BodyMeasurement.restore({
    id: '52000000-0000-4000-8000-000000000001',
    athleteId: '550e8400-e29b-41d4-a716-446655440011',
    weightKg: 70,
    heightCm: 176,
    bodyFatPct: 10.5,
    extraMetrics: { wingspanCm: 178 },
    recordedAt: '2026-04-10',
    recordedBy: '550e8400-e29b-41d4-a716-446655440001',
    createdAt: DEFAULT_CREATED_AT,
    ...overrides,
  });
}
