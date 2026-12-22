import { FixedClock } from '../../../../shared/testing/fixed-clock';
import type { AthleteReadScope, IamFacade } from '../../../iam';
import type { BodyMeasurementRepository } from '../../domain/repositories/body-measurement.repository.interface';
import { aBodyMeasurement } from '../../testing/physical.fixtures';
import { BodyMeasurementService } from './body-measurement.service';

describe('BodyMeasurementService', () => {
  const clock = new FixedClock('2026-04-15T12:00:00.000Z');
  const athleteId = '550e8400-e29b-41d4-a716-446655440011';
  const actor = {
    userId: '550e8400-e29b-41d4-a716-446655440001',
    athleteProfileId: athleteId,
  };
  const ownerScope: AthleteReadScope = { kind: 'OWNER' };

  let bodyMeasurementRepo: jest.Mocked<BodyMeasurementRepository>;
  let iamFacade: jest.Mocked<Pick<IamFacade, 'canManageAthlete'>>;
  let service: BodyMeasurementService;

  beforeEach(() => {
    bodyMeasurementRepo = {
      findById: jest.fn(),
      listByAthlete: jest.fn(),
      findLatestOnOrBefore: jest.fn(),
      save: jest.fn(),
    };
    iamFacade = {
      canManageAthlete: jest.fn(),
    };
    service = new BodyMeasurementService(
      bodyMeasurementRepo,
      iamFacade as unknown as IamFacade,
      clock,
    );
  });

  it('[PH-BMS-01] should record a body measurement when actor can manage the athlete and reject unauthorized writers with ATHLETE_ACCESS_DENIED', async () => {
    iamFacade.canManageAthlete.mockResolvedValue(true);

    const view = await service.recordBodyMeasurement(actor, athleteId, {
      weightKg: 70.35,
      heightCm: 176,
      bodyFatPct: 10.2,
      extraMetrics: { wingspanCm: 178 },
      recordedAt: '2026-04-15',
    });

    expect(view).toMatchObject({
      athleteId,
      weightKg: 70.35,
      heightCm: 176,
      bodyFatPct: 10.2,
      extraMetrics: { wingspanCm: 178 },
      recordedAt: '2026-04-15',
      recordedBy: actor.userId,
    });
    expect(bodyMeasurementRepo.save).toHaveBeenCalledTimes(1);

    iamFacade.canManageAthlete.mockResolvedValue(false);
    await expect(
      service.recordBodyMeasurement(actor, athleteId, {
        weightKg: 70,
        recordedAt: '2026-04-15',
      }),
    ).rejects.toMatchObject({ code: 'ATHLETE_ACCESS_DENIED' });
  });

  it('[PH-BMS-01] should list athlete body measurements with pagination, reject NONE readScope, and reject inverted from > to range', async () => {
    const m1 = aBodyMeasurement({ recordedAt: '2026-04-15', weightKg: 70.5 });
    const m2 = aBodyMeasurement({
      id: '52000000-0000-4000-8000-000000000002',
      recordedAt: '2026-04-10',
      weightKg: 70,
    });
    bodyMeasurementRepo.listByAthlete.mockResolvedValue({
      items: [m1, m2],
      total: 2,
    });

    const page = await service.listAthleteBodyMeasurements(athleteId, ownerScope, {
      from: '2026-04-01',
      to: '2026-04-15',
      limit: 20,
      offset: 0,
    });

    expect(page).toEqual({
      items: [m1.toSnapshot(), m2.toSnapshot()],
      total: 2,
      limit: 20,
      offset: 0,
    });
    expect(bodyMeasurementRepo.listByAthlete).toHaveBeenCalledWith(
      athleteId,
      { from: '2026-04-01', to: '2026-04-15' },
      { limit: 20, offset: 0 },
    );

    await expect(
      service.listAthleteBodyMeasurements(
        athleteId,
        { kind: 'NONE' },
        { limit: 20, offset: 0 },
      ),
    ).rejects.toMatchObject({ code: 'ATHLETE_ACCESS_DENIED' });

    await expect(
      service.listAthleteBodyMeasurements(athleteId, ownerScope, {
        from: '2026-04-20',
        to: '2026-04-10',
        limit: 20,
        offset: 0,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_DATE_RANGE' });
  });

  it('should resolve findLatestBodyWeightSummary using explicit onOrBeforeDate or defaulting to clock today, returning null when absent', async () => {
    const measurement = aBodyMeasurement({
      weightKg: 71.2,
      recordedAt: '2026-04-12',
    });
    bodyMeasurementRepo.findLatestOnOrBefore.mockResolvedValueOnce(measurement);

    const summary = await service.findLatestBodyWeightSummary(athleteId);
    expect(summary).toEqual({ weightKg: 71.2, recordedAt: '2026-04-12' });
    expect(bodyMeasurementRepo.findLatestOnOrBefore).toHaveBeenCalledWith(
      athleteId,
      '2026-04-15',
    );

    bodyMeasurementRepo.findLatestOnOrBefore.mockResolvedValueOnce(null);
    const missing = await service.findLatestBodyWeightSummary(athleteId, '2026-01-01');
    expect(missing).toBeNull();
    expect(bodyMeasurementRepo.findLatestOnOrBefore).toHaveBeenCalledWith(
      athleteId,
      '2026-01-01',
    );
  });
});
