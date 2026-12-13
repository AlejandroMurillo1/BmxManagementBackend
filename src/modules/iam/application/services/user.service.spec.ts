import type { UserRepository } from '../../domain/repositories/user.repository.interface';
import { aUser } from '../../testing/iam.fixtures';
import { UserService } from './user.service';

function setup() {
  const userRepo: jest.Mocked<UserRepository> = {
    findById: jest.fn(),
    findByEmail: jest.fn(),
    existsByEmail: jest.fn(),
    findAuthContext: jest.fn(),
    save: jest.fn(),
  };

  return {
    service: new UserService(userRepo),
    userRepo,
  };
}

describe('UserService', () => {
  it('should resolve getAuthContext delegating to UserRepository', async () => {
    const { service, userRepo } = setup();
    userRepo.findAuthContext.mockResolvedValue({
      userId: 'u1',
      email: 'rider@bmx.co',
      isActive: true,
      athleteProfileId: 'ath-1',
    });

    await expect(service.getAuthContext('u1')).resolves.toEqual({
      userId: 'u1',
      email: 'rider@bmx.co',
      isActive: true,
      athleteProfileId: 'ath-1',
    });
  });

  it('should map domain User to UserSummary or return null when missing', async () => {
    const { service, userRepo } = setup();
    const user = aUser();
    userRepo.findById.mockResolvedValueOnce(user);

    await expect(service.getUserSummary(user.id)).resolves.toEqual({
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isActive: true,
    });

    userRepo.findById.mockResolvedValueOnce(null);
    await expect(service.getUserSummary('missing')).resolves.toBeNull();
  });
});
