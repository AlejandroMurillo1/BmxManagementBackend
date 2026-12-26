import { FixedClock } from '../../../../shared/testing/fixed-clock';
import type { AthleteReadScope, IamFacade } from '../../../iam';
import { MeasurementMethod } from '../../domain/enums/measurement-method.enum';
import type { BodyMeasurementRepository } from '../../domain/repositories/body-measurement.repository.interface';
import type { ExerciseRepository } from '../../domain/repositories/exercise.repository.interface';
import type { OneRmRecordRepository } from '../../domain/repositories/one-rm-record.repository.interface';
import { RelativeStrengthCalculatorService } from '../../domain/services/relative-strength-calculator.service';
import {
  aBodyMeasurement,
  anExercise,
  aOneRmRecord,
  SEEDED_EXERCISE_BACK_SQUAT_ID,
  SEEDED_EXERCISE_DEADLIFT_ID,
} from '../../testing/physical.fixtures';
import { OneRmService } from './one-rm.service';

describe('OneRmService', () => {
  const clock = new FixedClock('2026-04-15T12:00:00.000Z');
  const athleteId = '550e8400-e29b-41d4-a716-446655440011';
  const coachActor = {
    userId: '550e8400-e29b-41d4-a716-446655440001',
    athleteProfileId: null,
  };
  const selfAthleteCoachActor = {
    userId: '550e8400-e29b-41d4-a716-446655440002',
    athleteProfileId: athleteId,
  };
  const ownerScope: AthleteReadScope = { kind: 'OWNER' };

  let oneRmRepo: jest.Mocked<OneRmRecordRepository>;
  let exerciseRepo: jest.Mocked<ExerciseRepository>;
  let bodyMeasurementRepo: jest.Mocked<BodyMeasurementRepository>;
  let iamFacade: jest.Mocked<
    Pick<
      IamFacade,
      'canManageAthlete' | 'isStaffOfAthlete' | 'isActiveAthleteOf'
    >
  >;
  let service: OneRmService;

  beforeEach(() => {
    oneRmRepo = {
      findById: jest.fn(),
      listByAthlete: jest.fn(),
      findLatestPerExercise: jest.fn(),
      save: jest.fn(),
    };
    exerciseRepo = {
      findById: jest.fn(),
      findByIds: jest.fn(),
      existsByNameInScope: jest.fn(),
      listAvailableForOrganization: jest.fn(),
      save: jest.fn(),
    };
    bodyMeasurementRepo = {
      findById: jest.fn(),
      listByAthlete: jest.fn(),
      findLatestOnOrBefore: jest.fn(),
      save: jest.fn(),
    };
    iamFacade = {
      canManageAthlete: jest.fn(),
      isStaffOfAthlete: jest.fn(),
      isActiveAthleteOf: jest.fn(),
    };
    service = new OneRmService(
      oneRmRepo,
      exerciseRepo,
      bodyMeasurementRepo,
      new RelativeStrengthCalculatorService(),
      iamFacade as unknown as IamFacade,
      clock,
    );
  });

  it('[PH-RMS-01] should mark isVerified = true when active staff records 1RM for an athlete and compute historical relativeStrengthRatio', async () => {
    iamFacade.canManageAthlete.mockResolvedValue(true);
    iamFacade.isStaffOfAthlete.mockResolvedValue(true);
    exerciseRepo.findById.mockResolvedValue(anExercise());
    bodyMeasurementRepo.findLatestOnOrBefore.mockResolvedValue(
      aBodyMeasurement({ weightKg: 70, recordedAt: '2026-04-10' }),
    );

    const view = await service.recordStrengthTest(coachActor, athleteId, {
      exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
      weightKg: 140,
      measurementMethod: MeasurementMethod.ENCODER,
      recordedAt: '2026-04-15',
      notes: 'Control oficial',
    });

    expect(view).toMatchObject({
      athleteId,
      exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
      exerciseName: 'Sentadilla Trasera',
      weightKg: 140,
      relativeStrengthRatio: 2,
      measurementMethod: MeasurementMethod.ENCODER,
      isVerified: true,
      recordedAt: '2026-04-15',
      recordedBy: coachActor.userId,
      notes: 'Control oficial',
    });
    expect(bodyMeasurementRepo.findLatestOnOrBefore).toHaveBeenCalledWith(
      athleteId,
      '2026-04-15',
    );
    expect(oneRmRepo.save).toHaveBeenCalledTimes(1);
  });

  it('[PH-RMS-02] should force isVerified = false when an athlete self-records their own 1RM even if they also hold a COACH role', async () => {
    iamFacade.canManageAthlete.mockResolvedValue(true);
    iamFacade.isStaffOfAthlete.mockResolvedValue(true);
    exerciseRepo.findById.mockResolvedValue(anExercise());
    bodyMeasurementRepo.findLatestOnOrBefore.mockResolvedValue(
      aBodyMeasurement({ weightKg: 70 }),
    );

    const view = await service.recordStrengthTest(
      selfAthleteCoachActor,
      athleteId,
      {
        exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
        weightKg: 140,
        measurementMethod: MeasurementMethod.DIRECT_TEST,
        recordedAt: '2026-04-15',
      },
    );

    expect(view.isVerified).toBe(false);
    expect(view.relativeStrengthRatio).toBe(2);
    expect(iamFacade.isStaffOfAthlete).not.toHaveBeenCalled();
  });

  it('[PH-RMS-03] should return relativeStrengthRatio = null when no body measurement exists on or before the 1RM recordedAt date', async () => {
    const orgId = '550e8400-e29b-41d4-a716-446655440020';
    iamFacade.canManageAthlete.mockResolvedValue(true);
    iamFacade.isStaffOfAthlete.mockResolvedValue(true);
    iamFacade.isActiveAthleteOf.mockResolvedValue(true);
    exerciseRepo.findById.mockResolvedValue(
      anExercise({
        id: '41000000-0000-4000-8000-000000000010',
        organizationId: orgId,
        name: 'Sentadilla Frontal Club',
        isSystemDefault: false,
      }),
    );
    bodyMeasurementRepo.findLatestOnOrBefore.mockResolvedValue(null);

    const view = await service.recordStrengthTest(coachActor, athleteId, {
      exerciseId: '41000000-0000-4000-8000-000000000010',
      weightKg: 120,
      measurementMethod: MeasurementMethod.ESTIMATED,
      recordedAt: '2026-01-05',
    });

    expect(view.relativeStrengthRatio).toBeNull();
    expect(view.exerciseName).toBe('Sentadilla Frontal Club');
  });

  it('[PH-RMS-04] should reject missing or inaccessible org exerciseId with EXERCISE_NOT_FOUND and unauthorized actor with ATHLETE_ACCESS_DENIED', async () => {
    iamFacade.canManageAthlete.mockResolvedValue(false);
    await expect(
      service.recordStrengthTest(coachActor, athleteId, {
        exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
        weightKg: 140,
        measurementMethod: MeasurementMethod.ENCODER,
        recordedAt: '2026-04-15',
      }),
    ).rejects.toMatchObject({ code: 'ATHLETE_ACCESS_DENIED' });

    iamFacade.canManageAthlete.mockResolvedValue(true);
    exerciseRepo.findById.mockResolvedValue(null);
    await expect(
      service.recordStrengthTest(coachActor, athleteId, {
        exerciseId: '40000000-0000-4000-8000-000000000099',
        weightKg: 140,
        measurementMethod: MeasurementMethod.ENCODER,
        recordedAt: '2026-04-15',
      }),
    ).rejects.toMatchObject({ code: 'EXERCISE_NOT_FOUND' });

    exerciseRepo.findById.mockResolvedValue(
      anExercise({
        id: '41000000-0000-4000-8000-000000000088',
        organizationId: '550e8400-e29b-41d4-a716-446655440099',
        isSystemDefault: false,
      }),
    );
    iamFacade.isActiveAthleteOf.mockResolvedValue(false);
    await expect(
      service.recordStrengthTest(coachActor, athleteId, {
        exerciseId: '41000000-0000-4000-8000-000000000088',
        weightKg: 140,
        measurementMethod: MeasurementMethod.ENCODER,
        recordedAt: '2026-04-15',
      }),
    ).rejects.toMatchObject({ code: 'EXERCISE_NOT_FOUND' });
  });

  it('[PH-RMS-05] should list athlete 1RMs computing each item relativeStrengthRatio with the body weight effective on its own recordedAt date', async () => {
    const aprilRecord = aOneRmRecord({
      id: '51000000-0000-4000-8000-000000000001',
      exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
      weightKg: 140,
      recordedAt: '2026-04-15',
      isVerified: true,
    });
    const febRecord = aOneRmRecord({
      id: '51000000-0000-4000-8000-000000000002',
      exerciseId: SEEDED_EXERCISE_DEADLIFT_ID,
      weightKg: 136,
      recordedAt: '2026-02-10',
      isVerified: true,
    });

    oneRmRepo.listByAthlete.mockResolvedValue({
      items: [aprilRecord, febRecord],
      total: 2,
    });
    exerciseRepo.findByIds.mockResolvedValue([
      anExercise({ id: SEEDED_EXERCISE_BACK_SQUAT_ID, name: 'Sentadilla Trasera' }),
      anExercise({ id: SEEDED_EXERCISE_DEADLIFT_ID, name: 'Peso Muerto' }),
    ]);
    bodyMeasurementRepo.findLatestOnOrBefore.mockImplementation(
      async (_id, date) => {
        if (date === '2026-04-15') {
          return aBodyMeasurement({ weightKg: 70, recordedAt: '2026-04-10' });
        }
        return aBodyMeasurement({ weightKg: 68, recordedAt: '2026-02-01' });
      },
    );

    const page = await service.listAthleteOneRms(athleteId, ownerScope, {
      exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
      from: '2026-01-01',
      to: '2026-04-15',
      verifiedOnly: true,
      limit: 20,
      offset: 0,
    });

    expect(page.total).toBe(2);
    expect(page.items[0]?.relativeStrengthRatio).toBe(2);
    expect(page.items[0]?.exerciseName).toBe('Sentadilla Trasera');
    expect(page.items[1]?.relativeStrengthRatio).toBe(2);
    expect(page.items[1]?.exerciseName).toBe('Peso Muerto');

    oneRmRepo.listByAthlete.mockResolvedValueOnce({ items: [], total: 0 });
    const emptyPage = await service.listAthleteOneRms(athleteId, ownerScope, {
      limit: 10,
      offset: 0,
    });
    expect(emptyPage.items).toEqual([]);

    await expect(
      service.listAthleteOneRms(
        athleteId,
        { kind: 'NONE' },
        { limit: 10, offset: 0 },
      ),
    ).rejects.toMatchObject({ code: 'ATHLETE_ACCESS_DENIED' });

    await expect(
      service.listAthleteOneRms(athleteId, ownerScope, {
        from: '2026-04-15',
        to: '2026-04-01',
        limit: 10,
        offset: 0,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_DATE_RANGE' });
  });

  it('should expose getLatestOneRmsForAthlete and computeRelativeStrength for PhysicalFacade', async () => {
    oneRmRepo.findLatestPerExercise.mockResolvedValueOnce([]);
    expect(await service.getLatestOneRmsForAthlete(athleteId)).toEqual([]);

    const squat = aOneRmRecord({
      exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
      weightKg: 140,
      recordedAt: '2026-04-15',
      isVerified: true,
    });
    const deadlift = aOneRmRecord({
      id: '51000000-0000-4000-8000-000000000002',
      exerciseId: SEEDED_EXERCISE_DEADLIFT_ID,
      weightKg: 161,
      recordedAt: '2026-04-15',
      isVerified: false,
    });
    oneRmRepo.findLatestPerExercise.mockResolvedValueOnce([squat, deadlift]);
    exerciseRepo.findByIds.mockResolvedValueOnce([
      anExercise({ id: SEEDED_EXERCISE_BACK_SQUAT_ID, name: 'Sentadilla Trasera' }),
      anExercise({ id: SEEDED_EXERCISE_DEADLIFT_ID, name: 'Peso Muerto' }),
    ]);
    bodyMeasurementRepo.findLatestOnOrBefore.mockResolvedValue(
      aBodyMeasurement({ weightKg: 70, recordedAt: '2026-04-10' }),
    );

    const summaries = await service.getLatestOneRmsForAthlete(athleteId);
    expect(summaries).toEqual([
      {
        exerciseId: SEEDED_EXERCISE_DEADLIFT_ID,
        exerciseName: 'Peso Muerto',
        weightKg: 161,
        relativeStrengthRatio: 2.3,
        isVerified: false,
        recordedAt: '2026-04-15',
      },
      {
        exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
        exerciseName: 'Sentadilla Trasera',
        weightKg: 140,
        relativeStrengthRatio: 2,
        isVerified: true,
        recordedAt: '2026-04-15',
      },
    ]);
    // Same date '2026-04-15' deduplicated to a single lookup!
    expect(bodyMeasurementRepo.findLatestOnOrBefore).toHaveBeenCalledTimes(1);

    expect(service.computeRelativeStrength(140, 70)).toBe(2);
    expect(service.computeRelativeStrength(140, null)).toBeNull();
  });
});
