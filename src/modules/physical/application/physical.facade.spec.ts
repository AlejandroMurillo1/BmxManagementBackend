import { SEEDED_EXERCISE_BACK_SQUAT_ID } from '../testing/physical.fixtures';
import { PhysicalFacade } from './physical.facade';
import type { BodyMeasurementService } from './services/body-measurement.service';
import type { OneRmService } from './services/one-rm.service';

describe('PhysicalFacade', () => {
  const athleteId = '550e8400-e29b-41d4-a716-446655440011';

  let bodyMeasurementService: jest.Mocked<
    Pick<BodyMeasurementService, 'findLatestBodyWeightSummary'>
  >;
  let oneRmService: jest.Mocked<
    Pick<OneRmService, 'getLatestOneRmsForAthlete' | 'computeRelativeStrength'>
  >;
  let facade: PhysicalFacade;

  beforeEach(() => {
    bodyMeasurementService = {
      findLatestBodyWeightSummary: jest.fn(),
    };
    oneRmService = {
      getLatestOneRmsForAthlete: jest.fn(),
      computeRelativeStrength: jest.fn(),
    };
    facade = new PhysicalFacade(
      bodyMeasurementService as unknown as BodyMeasurementService,
      oneRmService as unknown as OneRmService,
    );
  });

  it('should delegate getLatestBodyWeight, getLatestOneRms and computeRelativeStrength strictly to Application Services', async () => {
    bodyMeasurementService.findLatestBodyWeightSummary.mockResolvedValueOnce({
      weightKg: 70.5,
      recordedAt: '2026-04-10',
    });
    expect(await facade.getLatestBodyWeight(athleteId, '2026-04-15')).toEqual({
      weightKg: 70.5,
      recordedAt: '2026-04-10',
    });
    expect(
      bodyMeasurementService.findLatestBodyWeightSummary,
    ).toHaveBeenCalledWith(athleteId, '2026-04-15');

    bodyMeasurementService.findLatestBodyWeightSummary.mockResolvedValueOnce(null);
    expect(await facade.getLatestBodyWeight(athleteId)).toBeNull();
    expect(
      bodyMeasurementService.findLatestBodyWeightSummary,
    ).toHaveBeenCalledWith(athleteId, undefined);

    const summaries = [
      {
        exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
        exerciseName: 'Sentadilla Trasera',
        weightKg: 141,
        relativeStrengthRatio: 2,
        isVerified: true,
        recordedAt: '2026-04-15',
      },
    ];
    oneRmService.getLatestOneRmsForAthlete.mockResolvedValue(summaries);
    expect(await facade.getLatestOneRms(athleteId)).toEqual(summaries);
    expect(oneRmService.getLatestOneRmsForAthlete).toHaveBeenCalledWith(athleteId);

    oneRmService.computeRelativeStrength.mockReturnValue(2);
    expect(facade.computeRelativeStrength(141, 70.5)).toBe(2);
    expect(oneRmService.computeRelativeStrength).toHaveBeenCalledWith(141, 70.5);
  });
});
