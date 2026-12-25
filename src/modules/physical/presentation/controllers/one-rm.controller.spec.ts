import type {
  AthleteAccessContextValue,
  AuthenticatedUser,
} from '../../../iam';
import type { OneRmService } from '../../application/services/one-rm.service';
import type { OneRmView } from '../../application/views/one-rm.view';
import { MeasurementMethod } from '../../domain/enums/measurement-method.enum';
import { SEEDED_EXERCISE_BACK_SQUAT_ID } from '../../testing/physical.fixtures';
import { ListOneRmQueryDto } from '../dto/list-one-rm-query.dto';
import { OneRmController } from './one-rm.controller';

describe('OneRmController', () => {
  const athleteId = '550e8400-e29b-41d4-a716-446655440011';
  const actor: AuthenticatedUser = {
    userId: '550e8400-e29b-41d4-a716-446655440001',
    email: 'coach@club.co',
    athleteProfileId: null,
  };
  const athleteAccess: AthleteAccessContextValue = {
    athleteProfileId: athleteId,
    scope: { kind: 'OWNER' },
  };

  const sampleView: OneRmView = {
    id: '51000000-0000-4000-8000-000000000001',
    athleteId,
    exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
    exerciseName: 'Sentadilla Trasera',
    weightKg: 140,
    relativeStrengthRatio: 2,
    measurementMethod: MeasurementMethod.ENCODER,
    isVerified: true,
    recordedAt: '2026-04-15',
    recordedBy: actor.userId,
    notes: 'Control oficial',
    createdAt: new Date('2026-04-15T12:00:00.000Z'),
  };

  it('should delegate recordStrengthTest and listAthleteOneRms (with and without optional filters) mapping to response DTOs', async () => {
    const oneRmService: jest.Mocked<
      Pick<OneRmService, 'recordStrengthTest' | 'listAthleteOneRms'>
    > = {
      recordStrengthTest: jest.fn().mockResolvedValue(sampleView),
      listAthleteOneRms: jest.fn().mockResolvedValue({
        items: [sampleView],
        total: 1,
        limit: 20,
        offset: 0,
      }),
    };
    const controller = new OneRmController(oneRmService as unknown as OneRmService);

    const created = await controller.recordStrengthTest(actor, athleteId, {
      exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
      weightKg: 140,
      measurementMethod: MeasurementMethod.ENCODER,
      recordedAt: '2026-04-15',
      notes: 'Control oficial',
    });
    expect(oneRmService.recordStrengthTest).toHaveBeenCalledWith(
      { userId: actor.userId, athleteProfileId: null },
      athleteId,
      expect.objectContaining({ weightKg: 140 }),
    );
    expect(created).toMatchObject({
      id: sampleView.id,
      relativeStrengthRatio: 2,
      isVerified: true,
      createdAt: '2026-04-15T12:00:00.000Z',
    });

    const fullQuery = Object.assign(new ListOneRmQueryDto(), {
      exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
      from: '2026-01-01',
      to: '2026-04-15',
      verifiedOnly: true,
      limit: 20,
      offset: 0,
    });
    const page = await controller.listAthleteOneRms(
      athleteId,
      athleteAccess,
      fullQuery,
    );
    expect(oneRmService.listAthleteOneRms).toHaveBeenCalledWith(
      athleteId,
      athleteAccess.scope,
      {
        exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
        from: '2026-01-01',
        to: '2026-04-15',
        verifiedOnly: true,
        limit: 20,
        offset: 0,
      },
    );
    expect(page.total).toBe(1);
    expect(page.items[0]?.exerciseName).toBe('Sentadilla Trasera');

    const minimalQuery = new ListOneRmQueryDto();
    await controller.listAthleteOneRms(athleteId, athleteAccess, minimalQuery);
    expect(oneRmService.listAthleteOneRms).toHaveBeenLastCalledWith(
      athleteId,
      athleteAccess.scope,
      { limit: 20, offset: 0 },
    );
  });
});
