import type {
  AthleteAccessContextValue,
  AuthenticatedUser,
} from '../../../iam';
import type { BodyMeasurementService } from '../../application/services/body-measurement.service';
import type { BodyMeasurementView } from '../../application/views/body-measurement.view';
import { ListBodyMeasurementsQueryDto } from '../dto/list-body-measurements-query.dto';
import { BodyMeasurementController } from './body-measurement.controller';

describe('BodyMeasurementController', () => {
  const athleteId = '550e8400-e29b-41d4-a716-446655440011';
  const actor: AuthenticatedUser = {
    userId: '550e8400-e29b-41d4-a716-446655440001',
    email: 'athlete@bmx.co',
    athleteProfileId: athleteId,
  };
  const athleteAccess: AthleteAccessContextValue = {
    athleteProfileId: athleteId,
    scope: { kind: 'OWNER' },
  };

  const sampleView: BodyMeasurementView = {
    id: '52000000-0000-4000-8000-000000000001',
    athleteId,
    weightKg: 70.4,
    heightCm: 176,
    bodyFatPct: 10.2,
    extraMetrics: { wingspanCm: 178 },
    recordedAt: '2026-04-15',
    recordedBy: actor.userId,
    createdAt: new Date('2026-04-15T12:00:00.000Z'),
  };

  it('should delegate recordBodyMeasurement and listAthleteBodyMeasurements (with and without date filters) mapping to response DTOs', async () => {
    const bodyMeasurementService: jest.Mocked<
      Pick<
        BodyMeasurementService,
        'recordBodyMeasurement' | 'listAthleteBodyMeasurements'
      >
    > = {
      recordBodyMeasurement: jest.fn().mockResolvedValue(sampleView),
      listAthleteBodyMeasurements: jest.fn().mockResolvedValue({
        items: [sampleView],
        total: 1,
        limit: 20,
        offset: 0,
      }),
    };
    const controller = new BodyMeasurementController(
      bodyMeasurementService as unknown as BodyMeasurementService,
    );

    const created = await controller.recordBodyMeasurement(actor, athleteId, {
      weightKg: 70.4,
      heightCm: 176,
      bodyFatPct: 10.2,
      extraMetrics: { wingspanCm: 178 },
      recordedAt: '2026-04-15',
    });
    expect(bodyMeasurementService.recordBodyMeasurement).toHaveBeenCalledWith(
      { userId: actor.userId, athleteProfileId: athleteId },
      athleteId,
      expect.objectContaining({ weightKg: 70.4 }),
    );
    expect(created).toMatchObject({
      id: sampleView.id,
      weightKg: 70.4,
      createdAt: '2026-04-15T12:00:00.000Z',
    });

    const filteredQuery = Object.assign(new ListBodyMeasurementsQueryDto(), {
      from: '2026-01-01',
      to: '2026-04-15',
      limit: 20,
      offset: 0,
    });
    const page = await controller.listAthleteBodyMeasurements(
      athleteId,
      athleteAccess,
      filteredQuery,
    );
    expect(bodyMeasurementService.listAthleteBodyMeasurements).toHaveBeenCalledWith(
      athleteId,
      athleteAccess.scope,
      {
        from: '2026-01-01',
        to: '2026-04-15',
        limit: 20,
        offset: 0,
      },
    );
    expect(page.total).toBe(1);

    const minimalQuery = new ListBodyMeasurementsQueryDto();
    await controller.listAthleteBodyMeasurements(
      athleteId,
      athleteAccess,
      minimalQuery,
    );
    expect(
      bodyMeasurementService.listAthleteBodyMeasurements,
    ).toHaveBeenLastCalledWith(athleteId, athleteAccess.scope, {
      limit: 20,
      offset: 0,
    });
  });
});
