import {
  BusinessRuleViolationError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationDomainError,
} from '../../../../shared/domain/errors/domain-error';
import { ExerciseCategory } from '../enums/exercise-category.enum';
import { MeasurementMethod } from '../enums/measurement-method.enum';
import { PhysicalErrors } from './physical.errors';

describe('PhysicalErrors & Domain Enums', () => {
  it('should expose exact ExerciseCategory and MeasurementMethod enum values', () => {
    expect(Object.values(ExerciseCategory)).toEqual([
      'STRENGTH',
      'POWER',
      'PLYOMETRICS',
      'CORE',
      'OTHER',
    ]);
    expect(Object.values(MeasurementMethod)).toEqual([
      'ENCODER',
      'DIRECT_TEST',
      'ESTIMATED',
    ]);
  });

  it('should instantiate every PhysicalErrors factory with exact error class and code', () => {
    const cases = [
      {
        err: PhysicalErrors.exerciseNotFound(),
        cls: NotFoundError,
        code: 'EXERCISE_NOT_FOUND',
      },
      {
        err: PhysicalErrors.referencedExerciseNotFound(),
        cls: BusinessRuleViolationError,
        code: 'EXERCISE_NOT_FOUND',
      },
      {
        err: PhysicalErrors.oneRmNotFound(),
        cls: NotFoundError,
        code: 'ONE_RM_NOT_FOUND',
      },
      {
        err: PhysicalErrors.bodyMeasurementNotFound(),
        cls: NotFoundError,
        code: 'BODY_MEASUREMENT_NOT_FOUND',
      },
      {
        err: PhysicalErrors.exerciseAlreadyExists(),
        cls: ConflictError,
        code: 'EXERCISE_ALREADY_EXISTS',
      },
      {
        err: PhysicalErrors.insufficientOrgRole(),
        cls: ForbiddenError,
        code: 'INSUFFICIENT_ORG_ROLE',
      },
      {
        err: PhysicalErrors.athleteAccessDenied(),
        cls: ForbiddenError,
        code: 'ATHLETE_ACCESS_DENIED',
      },
      {
        err: PhysicalErrors.invalidExercise('name', 'Too short'),
        cls: ValidationDomainError,
        code: 'INVALID_EXERCISE',
      },
      {
        err: PhysicalErrors.invalidWeight('weightKg', 'Must be > 0'),
        cls: ValidationDomainError,
        code: 'INVALID_WEIGHT',
      },
      {
        err: PhysicalErrors.invalidMeasurement('heightCm', 'Out of range'),
        cls: ValidationDomainError,
        code: 'INVALID_MEASUREMENT',
      },
      {
        err: PhysicalErrors.invalidRecordedDate(),
        cls: ValidationDomainError,
        code: 'INVALID_RECORDED_DATE',
      },
      {
        err: PhysicalErrors.invalidExtraMetrics(),
        cls: ValidationDomainError,
        code: 'INVALID_EXTRA_METRICS',
      },
      {
        err: PhysicalErrors.invalidDateRange(),
        cls: ValidationDomainError,
        code: 'INVALID_DATE_RANGE',
      },
    ];

    for (const c of cases) {
      expect(c.err).toBeInstanceOf(c.cls);
      expect(c.err.code).toBe(c.code);
    }

    expect(PhysicalErrors.invalidRecordedDate('Future date').message).toBe(
      'Future date',
    );
    expect(PhysicalErrors.invalidExtraMetrics('Too many keys').message).toBe(
      'Too many keys',
    );
    expect(PhysicalErrors.invalidDateRange('Bad range').message).toBe('Bad range');
  });
});
