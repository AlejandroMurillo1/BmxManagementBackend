import { Test } from '@nestjs/testing';
import { AthleteProfileService } from '../../application/services/athlete-profile.service';
import { Gender } from '../../domain/enums/gender.enum';
import { AthleteProfileController } from './athlete-profile.controller';

const sampleProfileView = {
  id: 'ath-1',
  userId: 'user-1',
  birthDate: '2005-04-12',
  gender: Gender.MALE,
  category: 'Elite Men',
  createdAt: new Date('2026-01-15T12:00:00.000Z'),
  updatedAt: new Date('2026-01-15T12:00:00.000Z'),
};

describe('AthleteProfileController', () => {
  let controller: AthleteProfileController;
  let service: jest.Mocked<
    Pick<AthleteProfileService, 'createForUser' | 'getByUserId' | 'updateForUser'>
  >;

  beforeEach(async () => {
    service = {
      createForUser: jest.fn().mockResolvedValue(sampleProfileView),
      getByUserId: jest.fn().mockResolvedValue(sampleProfileView),
      updateForUser: jest.fn().mockResolvedValue({
        ...sampleProfileView,
        category: 'Supercross',
      }),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [AthleteProfileController],
      providers: [{ provide: AthleteProfileService, useValue: service }],
    }).compile();

    controller = moduleRef.get(AthleteProfileController);
  });

  it('[IAM-CTL-05] should delegate createMe, getMe and updateMe with authenticated user.userId', async () => {
    const actor = { userId: 'user-1', email: 'a@b.co', athleteProfileId: null };

    const created = await controller.createMe(actor, { category: 'Elite Men' });
    expect(service.createForUser).toHaveBeenCalledWith('user-1', { category: 'Elite Men' });
    expect(created.id).toBe('ath-1');

    const current = await controller.getMe(actor);
    expect(service.getByUserId).toHaveBeenCalledWith('user-1');
    expect(current.userId).toBe('user-1');

    const updated = await controller.updateMe(actor, { category: 'Supercross' });
    expect(service.updateForUser).toHaveBeenCalledWith('user-1', { category: 'Supercross' });
    expect(updated.category).toBe('Supercross');
  });
});
