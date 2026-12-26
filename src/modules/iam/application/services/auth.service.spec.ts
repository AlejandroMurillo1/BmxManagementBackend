import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { PassthroughUnitOfWork } from '../../../../shared/testing/passthrough-unit-of-work';
import { Gender } from '../../domain/enums/gender.enum';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { OrganizationType } from '../../domain/enums/organization-type.enum';
import { IamErrors } from '../../domain/errors/iam.errors';
import type { AthleteProfileRepository } from '../../domain/repositories/athlete-profile.repository.interface';
import type { MembershipRepository } from '../../domain/repositories/membership.repository.interface';
import type { UserRepository } from '../../domain/repositories/user.repository.interface';
import { anAthleteProfile, anOrganization, aUser } from '../../testing/iam.fixtures';
import type { PasswordHasher } from '../ports/password-hasher.port';
import type { AuthTokenService } from './auth-token.service';
import { AuthService } from './auth.service';

function setup() {
  const clock = new FixedClock('2026-01-15T12:00:00.000Z');
  const uow = new PassthroughUnitOfWork();

  const userRepo: jest.Mocked<UserRepository> = {
    findById: jest.fn(),
    findByEmail: jest.fn(),
    existsByEmail: jest.fn(),
    findAuthContext: jest.fn(),
    save: jest.fn(),
  };

  const athleteProfileRepo: jest.Mocked<AthleteProfileRepository> = {
    findById: jest.fn(),
    findByUserId: jest.fn(),
    findByIds: jest.fn(),
    save: jest.fn(),
  };

  const membershipRepo: jest.Mocked<MembershipRepository> = {
    findById: jest.fn(),
    findOne: jest.fn(),
    findActiveByUserAndOrg: jest.fn(),
    findActiveOrganizationsOfUser: jest.fn(),
    countActiveByRole: jest.fn(),
    listByOrganization: jest.fn(),
    isActiveAthleteOf: jest.fn(),
    listActiveAthleteProfileIds: jest.fn(),
    findSharedStaffOrganizations: jest.fn(),
    save: jest.fn(),
    saveMany: jest.fn(),
  };

  const passwordHasher: jest.Mocked<PasswordHasher> = {
    hash: jest.fn().mockResolvedValue('hashed-pwd'),
    verify: jest.fn(),
  };

  const tokenService: jest.Mocked<
    Pick<
      AuthTokenService,
      'accessTtlSeconds' | 'signAccessToken' | 'signRefreshToken' | 'verifyRefreshToken'
    >
  > = {
    accessTtlSeconds: 900,
    signAccessToken: jest.fn().mockResolvedValue('access-jwt'),
    signRefreshToken: jest.fn().mockResolvedValue('refresh-jwt'),
    verifyRefreshToken: jest.fn(),
  };

  const service = new AuthService(
    userRepo,
    athleteProfileRepo,
    membershipRepo,
    passwordHasher,
    tokenService as unknown as AuthTokenService,
    uow,
    clock,
  );

  return {
    service,
    userRepo,
    athleteProfileRepo,
    membershipRepo,
    passwordHasher,
    tokenService,
  };
}

describe('AuthService', () => {
  it('[IAM-AUTH-01] should register user + athleteProfile inside UnitOfWork when createAthleteProfile=true', async () => {
    const { service, userRepo, athleteProfileRepo, passwordHasher } = setup();
    userRepo.existsByEmail.mockResolvedValue(false);

    const result = await service.register({
      email: 'mariana@bmx.co',
      password: 'Password123',
      firstName: 'Mariana',
      lastName: 'Pajon',
      createAthleteProfile: true,
      birthDate: '1991-10-10',
      gender: Gender.FEMALE,
      category: 'Elite Women',
    });

    expect(passwordHasher.hash).toHaveBeenCalledWith('Password123');
    expect(userRepo.save).toHaveBeenCalledTimes(1);
    expect(athleteProfileRepo.save).toHaveBeenCalledTimes(1);
    expect(result.accessToken).toBe('access-jwt');
    expect(result.refreshToken).toBe('refresh-jwt');
    expect(result.expiresIn).toBe(900);
    expect(result.athleteProfileId).toEqual(expect.any(String));
    expect(result.user.email).toBe('mariana@bmx.co');
  });

  it('[IAM-AUTH-02] should register user without athleteProfile when createAthleteProfile=false', async () => {
    const { service, userRepo, athleteProfileRepo } = setup();
    userRepo.existsByEmail.mockResolvedValue(false);

    const result = await service.register({
      email: 'coach@bmx.co',
      password: 'Password123',
      firstName: 'German',
      lastName: 'Medina',
      createAthleteProfile: false,
    });

    expect(userRepo.save).toHaveBeenCalledTimes(1);
    expect(athleteProfileRepo.save).not.toHaveBeenCalled();
    expect(result.athleteProfileId).toBeNull();
  });

  it('[IAM-AUTH-03] should normalize email before checking duplicates and saving', async () => {
    const { service, userRepo } = setup();
    userRepo.existsByEmail.mockResolvedValue(false);

    const result = await service.register({
      email: ' A@B.co ',
      password: 'Password123',
      firstName: 'A',
      lastName: 'B',
      createAthleteProfile: false,
    });

    expect(userRepo.existsByEmail).toHaveBeenCalledWith('a@b.co');
    expect(result.user.email).toBe('a@b.co');
  });

  it('[IAM-AUTH-04] should throw EMAIL_ALREADY_REGISTERED without hashing password when email exists', async () => {
    const { service, userRepo, passwordHasher } = setup();
    userRepo.existsByEmail.mockResolvedValue(true);

    await expect(
      service.register({
        email: 'dup@bmx.co',
        password: 'Password123',
        firstName: 'A',
        lastName: 'B',
        createAthleteProfile: true,
      }),
    ).rejects.toMatchObject({ code: 'EMAIL_ALREADY_REGISTERED' });

    expect(passwordHasher.hash).not.toHaveBeenCalled();
  });

  it('[IAM-AUTH-05] should authenticate active user with valid credentials and return tokens', async () => {
    const { service, userRepo, athleteProfileRepo, passwordHasher } = setup();
    const user = aUser();
    const profile = anAthleteProfile({ userId: user.id });
    userRepo.findByEmail.mockResolvedValue(user);
    passwordHasher.verify.mockResolvedValue(true);
    athleteProfileRepo.findByUserId.mockResolvedValue(profile);

    const result = await service.login('  RIDER@bmx.co ', 'Password123');

    expect(userRepo.findByEmail).toHaveBeenCalledWith('rider@bmx.co');
    expect(passwordHasher.verify).toHaveBeenCalledWith(user.passwordHash, 'Password123');
    expect(result.athleteProfileId).toBe(profile.id);
    expect(result.accessToken).toBe('access-jwt');
  });

  it('[IAM-AUTH-06] should call verify(null, pwd) for anti-timing and throw INVALID_CREDENTIALS when email is unknown', async () => {
    const { service, userRepo, passwordHasher } = setup();
    userRepo.findByEmail.mockResolvedValue(null);
    passwordHasher.verify.mockResolvedValue(false);

    await expect(service.login('missing@bmx.co', 'Password123')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    expect(passwordHasher.verify).toHaveBeenCalledWith(null, 'Password123');
  });

  it('[IAM-AUTH-07] should throw INVALID_CREDENTIALS on wrong password', async () => {
    const { service, userRepo, passwordHasher } = setup();
    userRepo.findByEmail.mockResolvedValue(aUser());
    passwordHasher.verify.mockResolvedValue(false);

    await expect(service.login('rider@bmx.co', 'WrongPass')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
  });

  it('[IAM-AUTH-08] should throw INVALID_CREDENTIALS when user is inactive even if password matches', async () => {
    const { service, userRepo, passwordHasher } = setup();
    userRepo.findByEmail.mockResolvedValue(aUser({ isActive: false }));
    passwordHasher.verify.mockResolvedValue(true);

    await expect(service.login('rider@bmx.co', 'Password123')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
  });

  it('[IAM-AUTH-09] should rotate access and refresh tokens when refresh token is valid and user is active', async () => {
    const { service, userRepo, athleteProfileRepo, tokenService } = setup();
    const user = aUser();
    tokenService.verifyRefreshToken.mockResolvedValue({ userId: user.id });
    userRepo.findById.mockResolvedValue(user);
    athleteProfileRepo.findByUserId.mockResolvedValue(null);
    tokenService.signAccessToken.mockResolvedValue('new-access');
    tokenService.signRefreshToken.mockResolvedValue('new-refresh');

    const result = await service.refresh('valid-refresh-cookie');

    expect(result.accessToken).toBe('new-access');
    expect(result.refreshToken).toBe('new-refresh');
    expect(result.athleteProfileId).toBeNull();
  });

  it('[IAM-AUTH-10] should throw REFRESH_TOKEN_MISSING when refresh token is undefined or blank', async () => {
    const { service } = setup();

    await expect(service.refresh(undefined)).rejects.toMatchObject({
      code: 'REFRESH_TOKEN_MISSING',
    });
    await expect(service.refresh('   ')).rejects.toMatchObject({
      code: 'REFRESH_TOKEN_MISSING',
    });
  });

  it('[IAM-AUTH-11] should propagate REFRESH_TOKEN_INVALID when token verification fails', async () => {
    const { service, tokenService } = setup();
    tokenService.verifyRefreshToken.mockRejectedValue(IamErrors.refreshTokenInvalid());

    await expect(service.refresh('bad-token')).rejects.toMatchObject({
      code: 'REFRESH_TOKEN_INVALID',
    });
  });

  it('[IAM-AUTH-12] should throw REFRESH_TOKEN_INVALID when user does not exist or is inactive', async () => {
    const { service, userRepo, tokenService } = setup();
    tokenService.verifyRefreshToken.mockResolvedValue({ userId: 'u1' });

    userRepo.findById.mockResolvedValueOnce(null);
    await expect(service.refresh('tok')).rejects.toMatchObject({
      code: 'REFRESH_TOKEN_INVALID',
    });

    userRepo.findById.mockResolvedValueOnce(aUser({ isActive: false }));
    await expect(service.refresh('tok')).rejects.toMatchObject({
      code: 'REFRESH_TOKEN_INVALID',
    });
  });

  it('[IAM-AUTH-13] should return user, athleteProfile and flattened active memberships on me()', async () => {
    const { service, userRepo, athleteProfileRepo, membershipRepo } = setup();
    const user = aUser();
    const profile = anAthleteProfile({ userId: user.id });
    const org = anOrganization({ name: 'Selección Colombia', type: OrganizationType.SELECTION });

    userRepo.findById.mockResolvedValue(user);
    athleteProfileRepo.findByUserId.mockResolvedValue(profile);
    membershipRepo.findActiveOrganizationsOfUser.mockResolvedValue([
      { organization: org, roles: [MembershipRole.ATHLETE, MembershipRole.COACH] },
    ]);

    const me = await service.me(user.id);

    expect(me.user.email).toBe(user.email);
    expect(me.athleteProfile?.id).toBe(profile.id);
    expect(me.memberships).toEqual([
      {
        organizationId: org.id,
        organizationName: 'Selección Colombia',
        organizationType: OrganizationType.SELECTION,
        role: MembershipRole.ATHLETE,
      },
      {
        organizationId: org.id,
        organizationName: 'Selección Colombia',
        organizationType: OrganizationType.SELECTION,
        role: MembershipRole.COACH,
      },
    ]);
  });

  it('[IAM-AUTH-14] should throw USER_NOT_FOUND when me() is called for non-existent user', async () => {
    const { service, userRepo } = setup();
    userRepo.findById.mockResolvedValue(null);

    await expect(service.me('missing')).rejects.toMatchObject({
      code: 'USER_NOT_FOUND',
    });
  });
});
