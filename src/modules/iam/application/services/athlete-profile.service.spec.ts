import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { Gender } from '../../domain/enums/gender.enum';
import type { AthleteProfileRepository } from '../../domain/repositories/athlete-profile.repository.interface';
import { anAthleteProfile } from '../../testing/iam.fixtures';
import { AthleteProfileService } from './athlete-profile.service';

function setup() {
  const clock = new FixedClock('2026-01-15T12:00:00.000Z');
  const repo: jest.Mocked<AthleteProfileRepository> = {
    findById: jest.fn(),
    findByUserId: jest.fn(),
    findByIds: jest.fn(),
    save: jest.fn(),
  };

  return {
    service: new AthleteProfileService(repo, clock),
    repo,
    clock,
  };
}

describe('AthleteProfileService', () => {
  const userId = '00000000-0000-4000-8000-000000000001';

  it('[IAM-APS-01] should create and persist athlete profile for user without profile', async () => {
    const { service, repo } = setup();
    repo.findByUserId.mockResolvedValue(null);

    const view = await service.createForUser(userId, {
      birthDate: '2005-04-12',
      gender: Gender.MALE,
      category: 'Elite Men',
    });

    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(view.userId).toBe(userId);
    expect(view.birthDate).toBe('2005-04-12');
    expect(view.gender).toBe(Gender.MALE);
    expect(view.category).toBe('Elite Men');
  });

  it('[IAM-APS-02] should reject creating duplicate athlete profile with ATHLETE_PROFILE_ALREADY_EXISTS', async () => {
    const { service, repo } = setup();
    repo.findByUserId.mockResolvedValue(anAthleteProfile({ userId }));

    await expect(service.createForUser(userId, {})).rejects.toMatchObject({
      code: 'ATHLETE_PROFILE_ALREADY_EXISTS',
    });
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('[IAM-APS-03] should throw ATHLETE_PROFILE_NOT_FOUND on getByUserId or updateForUser when missing', async () => {
    const { service, repo } = setup();
    repo.findByUserId.mockResolvedValue(null);

    await expect(service.getByUserId(userId)).rejects.toMatchObject({
      code: 'ATHLETE_PROFILE_NOT_FOUND',
    });
    await expect(service.updateForUser(userId, { category: 'Junior' })).rejects.toMatchObject({
      code: 'ATHLETE_PROFILE_NOT_FOUND',
    });
  });

  it('[IAM-APS-04] should return existing profile on getByUserId and apply partial patch on updateForUser', async () => {
    const { service, repo } = setup();
    const profile = anAthleteProfile({
      userId,
      birthDate: '2000-10-10',
      gender: Gender.FEMALE,
      category: 'Elite Women',
    });
    repo.findByUserId.mockResolvedValue(profile);

    const current = await service.getByUserId(userId);
    expect(current.id).toBe(profile.id);

    const updated = await service.updateForUser(userId, { category: 'Supercross' });
    expect(updated.category).toBe('Supercross');
    expect(updated.gender).toBe(Gender.FEMALE);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it('[IAM-APS-05] should reject future birthDate on updateForUser with INVALID_BIRTH_DATE', async () => {
    const { service, repo } = setup();
    repo.findByUserId.mockResolvedValue(anAthleteProfile({ userId }));

    await expect(
      service.updateForUser(userId, { birthDate: '2099-01-01' }),
    ).rejects.toMatchObject({
      code: 'INVALID_BIRTH_DATE',
    });
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('should resolve summary queries findSummaryById, findSummaryByUserId and short-circuit findSummariesByIds([])', async () => {
    const { service, repo } = setup();
    const profile = anAthleteProfile({ userId });
    const summaryRow = {
      id: profile.id,
      userId,
      firstName: 'Mariana',
      lastName: 'Pajon',
      birthDate: profile.birthDate,
      gender: Gender.FEMALE,
      category: profile.category,
    };

    await expect(service.findSummariesByIds([])).resolves.toEqual([]);
    expect(repo.findByIds).not.toHaveBeenCalled();

    repo.findByIds.mockResolvedValueOnce([summaryRow]);
    await expect(service.findSummaryById(profile.id)).resolves.toEqual(summaryRow);

    repo.findByIds.mockResolvedValueOnce([]);
    await expect(service.findSummaryById('missing')).resolves.toBeNull();

    repo.findByUserId.mockResolvedValueOnce(profile);
    repo.findByIds.mockResolvedValueOnce([summaryRow]);
    await expect(service.findSummaryByUserId(userId)).resolves.toEqual(summaryRow);

    repo.findByUserId.mockResolvedValueOnce(null);
    await expect(service.findSummaryByUserId('missing')).resolves.toBeNull();
  });
});
