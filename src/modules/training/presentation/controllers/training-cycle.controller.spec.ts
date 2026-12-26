import type { AuthenticatedUser } from '../../../iam';
import type { TrainingCycleService } from '../../application/services/training-cycle.service';
import type { TrainingCycleView } from '../../application/views/training-cycle.view';
import { TrainingCycleController } from './training-cycle.controller';

describe('TrainingCycleController', () => {
  const actor: AuthenticatedUser = {
    userId: '550e8400-e29b-41d4-a716-446655440001',
    email: 'coach@club.co',
    athleteProfileId: '550e8400-e29b-41d4-a716-446655440011',
  };

  const sampleView: TrainingCycleView = {
    id: '550e8400-e29b-41d4-a716-446655440031',
    organizationId: '550e8400-e29b-41d4-a716-446655440021',
    name: 'Macrociclo Copa Nacional',
    startDate: '2026-03-01',
    endDate: '2026-06-30',
    notes: 'Preparación pista',
    createdBy: actor.userId,
    createdAt: new Date('2026-03-01T10:00:00.000Z'),
  };

  function setup() {
    const cycleService: jest.Mocked<
      Pick<TrainingCycleService, 'createCycle' | 'listCycles' | 'updateCycle'>
    > = {
      createCycle: jest.fn(),
      listCycles: jest.fn(),
      updateCycle: jest.fn(),
    };
    const controller = new TrainingCycleController(
      cycleService as unknown as TrainingCycleService,
    );
    return { controller, cycleService };
  }

  it('should delegate createTrainingCycle, listTrainingCycles and updateTrainingCycle and map views to TrainingCycleResponseDto', async () => {
    const { controller, cycleService } = setup();
    cycleService.createCycle.mockResolvedValueOnce(sampleView);
    cycleService.listCycles.mockResolvedValueOnce([sampleView]);
    cycleService.updateCycle.mockResolvedValueOnce({
      ...sampleView,
      name: 'Macrociclo Ajustado',
    });

    const created = await controller.createTrainingCycle(actor, {
      organizationId: sampleView.organizationId,
      name: sampleView.name,
      startDate: sampleView.startDate,
      endDate: sampleView.endDate,
      notes: sampleView.notes,
    });
    expect(cycleService.createCycle).toHaveBeenCalledWith(
      { userId: actor.userId, athleteProfileId: actor.athleteProfileId },
      expect.objectContaining({ name: sampleView.name }),
    );
    expect(created.createdAt).toBe('2026-03-01T10:00:00.000Z');

    const listed = await controller.listTrainingCycles(actor, {
      organizationId: sampleView.organizationId ?? undefined,
    });
    expect(cycleService.listCycles).toHaveBeenCalledWith(
      { userId: actor.userId, athleteProfileId: actor.athleteProfileId },
      sampleView.organizationId,
    );
    expect(listed).toHaveLength(1);

    const updated = await controller.updateTrainingCycle(actor, sampleView.id, {
      name: 'Macrociclo Ajustado',
    });
    expect(cycleService.updateCycle).toHaveBeenCalledWith(
      { userId: actor.userId, athleteProfileId: actor.athleteProfileId },
      sampleView.id,
      { name: 'Macrociclo Ajustado' },
    );
    expect(updated.name).toBe('Macrociclo Ajustado');
  });
});
