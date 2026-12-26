import { Test } from '@nestjs/testing';
import type { AuthenticatedUser } from '../../../iam';
import { BikeSetupService } from '../../application/services/bike-setup.service';
import type { BikeSetupView } from '../../application/views/bike-setup.view';
import { WheelClass } from '../../domain/enums/wheel-class.enum';
import { BikeSetupController } from './bike-setup.controller';

const sampleView: BikeSetupView = {
  id: '20000000-0000-4000-8000-000000000001',
  athleteId: '550e8400-e29b-41d4-a716-446655440010',
  name: 'Meybo Holeshot Pro',
  wheelClass: WheelClass.CLASS_20,
  frame: 'Meybo HSX',
  frameSize: 'Pro XXL',
  handlebar: 'Box One',
  handlebarRiseIn: 8.25,
  crankLengthMm: 175,
  chainringTeeth: 44,
  rearCogTeeth: 16,
  rearTireId: '10000000-0000-4000-8000-000000000006',
  frontTireId: null,
  defaultPsiFront: 85,
  defaultPsiRear: 90,
  isPrimary: true,
  isActive: true,
  computedGearing: {
    rolloutM: 4.28,
    gearInches: 53.57,
    gainRatio: 3.89,
  },
  createdAt: new Date('2026-02-20T12:00:00.000Z'),
  updatedAt: new Date('2026-02-20T12:00:00.000Z'),
};

describe('BikeSetupController', () => {
  let controller: BikeSetupController;
  let service: jest.Mocked<
    Pick<BikeSetupService, 'list' | 'create' | 'getOwned' | 'update' | 'archive'>
  >;

  beforeEach(async () => {
    service = {
      list: jest.fn().mockResolvedValue([sampleView]),
      create: jest.fn().mockResolvedValue(sampleView),
      getOwned: jest.fn().mockResolvedValue(sampleView),
      update: jest.fn().mockResolvedValue({ ...sampleView, name: 'Updated' }),
      archive: jest.fn().mockResolvedValue(undefined),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [BikeSetupController],
      providers: [{ provide: BikeSetupService, useValue: service }],
    }).compile();

    controller = moduleRef.get(BikeSetupController);
  });

  it('[EQ-CTL-03] should delegate list, create, getOne, update (including isPrimary) and archive using user.athleteProfileId', async () => {
    const user: AuthenticatedUser = {
      userId: 'user-1',
      email: 'rider@bmx.co',
      athleteProfileId: sampleView.athleteId,
    };

    const listed = await controller.list(user, { includeArchived: false });
    expect(service.list).toHaveBeenCalledWith(sampleView.athleteId, false);
    expect(listed[0]?.computedGearing.rolloutM).toBe(4.28);
    expect(listed[0]?.createdAt).toBe('2026-02-20T12:00:00.000Z');

    const created = await controller.create(user, {
      name: 'Meybo Holeshot Pro',
      wheelClass: WheelClass.CLASS_20,
      crankLengthMm: 175,
      chainringTeeth: 44,
      rearCogTeeth: 16,
      rearTireId: sampleView.rearTireId,
    });
    expect(service.create).toHaveBeenCalledWith(
      sampleView.athleteId,
      expect.objectContaining({ name: 'Meybo Holeshot Pro' }),
    );
    expect(created.id).toBe(sampleView.id);

    const single = await controller.getOne(user, sampleView.id);
    expect(service.getOwned).toHaveBeenCalledWith(sampleView.athleteId, sampleView.id);
    expect(single.id).toBe(sampleView.id);

    const updated = await controller.update(user, sampleView.id, {
      name: 'Updated',
      isPrimary: true,
    });
    expect(service.update).toHaveBeenCalledWith(sampleView.athleteId, sampleView.id, {
      name: 'Updated',
      isPrimary: true,
    });
    expect(updated.name).toBe('Updated');

    await expect(controller.archive(user, sampleView.id)).resolves.toBeUndefined();
    expect(service.archive).toHaveBeenCalledWith(sampleView.athleteId, sampleView.id);
  });
});
