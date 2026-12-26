import {
  BusinessRuleViolationError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationDomainError,
} from '../../../../shared/domain/errors/domain-error';
import { SurfaceType } from '../enums/surface-type.enum';
import { TestTypeCategory } from '../enums/test-type-category.enum';
import { TimingMethod } from '../enums/timing-method.enum';
import { TrackCondition } from '../enums/track-condition.enum';
import { WindCondition } from '../enums/wind-condition.enum';
import { TIMETRIALS_EVENTS } from '../events/round-recorded.event';
import { TimetrialsErrors } from './timetrials.errors';

describe('TimetrialsErrors & Domain Enums', () => {
  it('should expose exact domain enum values and event constant', () => {
    expect(Object.values(SurfaceType)).toEqual(['SOILTAC', 'DIRT', 'ASPHALT', 'MIXED']);
    expect(Object.values(TestTypeCategory)).toEqual([
      'FULL_LAP',
      'STRAIGHT',
      'HOLESHOT',
      'GATE_START',
      'SPRINT',
      'OTHER',
    ]);
    expect(Object.values(TrackCondition)).toEqual(['DRY', 'WET', 'MUDDY', 'LOOSE']);
    expect(Object.values(WindCondition)).toEqual([
      'NONE',
      'HEADWIND',
      'TAILWIND',
      'CROSSWIND',
    ]);
    expect(Object.values(TimingMethod)).toEqual([
      'PHOTOCELL',
      'MANUAL_STOPWATCH',
      'TRANSPONDER',
    ]);
    expect(TIMETRIALS_EVENTS.ROUND_RECORDED).toBe('timetrials.round.recorded');
  });

  it('should instantiate every TimetrialsErrors factory with exact error class, code and details', () => {
    const cases = [
      {
        err: TimetrialsErrors.trackNotFound(),
        cls: NotFoundError,
        code: 'TRACK_NOT_FOUND',
      },
      {
        err: TimetrialsErrors.testTypeNotFound(),
        cls: NotFoundError,
        code: 'TEST_TYPE_NOT_FOUND',
      },
      {
        err: TimetrialsErrors.referencedTestTypeNotFound(),
        cls: BusinessRuleViolationError,
        code: 'TEST_TYPE_NOT_FOUND',
      },
      {
        err: TimetrialsErrors.trainingSessionNotFound(),
        cls: NotFoundError,
        code: 'TRAINING_SESSION_NOT_FOUND',
      },
      {
        err: TimetrialsErrors.timeTrialBlockNotFound(),
        cls: NotFoundError,
        code: 'TIME_TRIAL_BLOCK_NOT_FOUND',
      },
      {
        err: TimetrialsErrors.timeTrialRoundNotFound(),
        cls: NotFoundError,
        code: 'TIME_TRIAL_ROUND_NOT_FOUND',
      },
      {
        err: TimetrialsErrors.trackAlreadyExists(),
        cls: ConflictError,
        code: 'TRACK_ALREADY_EXISTS',
      },
      {
        err: TimetrialsErrors.testTypeAlreadyExists(),
        cls: ConflictError,
        code: 'TEST_TYPE_ALREADY_EXISTS',
      },
      {
        err: TimetrialsErrors.roundAlreadyInvalidated(),
        cls: ConflictError,
        code: 'ROUND_ALREADY_INVALIDATED',
      },
      {
        err: TimetrialsErrors.duplicateRoundNumber(2),
        cls: ConflictError,
        code: 'DUPLICATE_ROUND_NUMBER',
      },
      {
        err: TimetrialsErrors.sessionCancelled(),
        cls: ConflictError,
        code: 'SESSION_CANCELLED',
      },
      {
        err: TimetrialsErrors.insufficientOrgRole(),
        cls: ForbiddenError,
        code: 'INSUFFICIENT_ORG_ROLE',
      },
      {
        err: TimetrialsErrors.sessionWriteDenied(),
        cls: ForbiddenError,
        code: 'SESSION_WRITE_DENIED',
      },
      {
        err: TimetrialsErrors.athleteRecordDenied(),
        cls: ForbiddenError,
        code: 'ATHLETE_RECORD_DENIED',
      },
      {
        err: TimetrialsErrors.roundInvalidationDenied(),
        cls: ForbiddenError,
        code: 'ROUND_INVALIDATION_DENIED',
      },
      {
        err: TimetrialsErrors.autonomousRoundMustBePrivate(),
        cls: BusinessRuleViolationError,
        code: 'AUTONOMOUS_ROUND_MUST_BE_PRIVATE',
      },
      {
        err: TimetrialsErrors.invalidTrack('lengthMeters', 'Out of range'),
        cls: ValidationDomainError,
        code: 'INVALID_TRACK',
      },
      {
        err: TimetrialsErrors.invalidTestType('distanceMeters', 'Out of range'),
        cls: ValidationDomainError,
        code: 'INVALID_TEST_TYPE',
      },
      {
        err: TimetrialsErrors.invalidTimeTrialBlock('sessionId', 'Blank'),
        cls: ValidationDomainError,
        code: 'INVALID_TIME_TRIAL_BLOCK',
      },
      {
        err: TimetrialsErrors.invalidTimeMs(),
        cls: ValidationDomainError,
        code: 'INVALID_TIME_MS',
      },
      {
        err: TimetrialsErrors.invalidSplits(),
        cls: ValidationDomainError,
        code: 'INVALID_SPLITS',
      },
      {
        err: TimetrialsErrors.invalidRound('roundNumber', 'Must be >= 1'),
        cls: ValidationDomainError,
        code: 'INVALID_ROUND',
      },
      {
        err: TimetrialsErrors.invalidInvalidationReason(),
        cls: ValidationDomainError,
        code: 'INVALID_INVALIDATION_REASON',
      },
      {
        err: TimetrialsErrors.invalidDateRange(),
        cls: ValidationDomainError,
        code: 'INVALID_DATE_RANGE',
      },
    ];

    for (const c of cases) {
      expect(c.err).toBeInstanceOf(c.cls);
      expect(c.err.code).toBe(c.code);
    }

    expect(TimetrialsErrors.invalidTimeMs('Custom').message).toBe('Custom');
    expect(TimetrialsErrors.invalidSplits('Bad splits').message).toBe('Bad splits');
    expect(TimetrialsErrors.invalidInvalidationReason('Blank').message).toBe('Blank');
    expect(TimetrialsErrors.invalidDateRange('Bad range').message).toBe('Bad range');
  });
});
