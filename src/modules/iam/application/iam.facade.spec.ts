import { Visibility } from '../../../shared/domain/visibility.enum';
import { Gender } from '../domain/enums/gender.enum';
import { MembershipRole } from '../domain/enums/membership-role.enum';
import { OrganizationType } from '../domain/enums/organization-type.enum';
import type { AthleteProfileRepository } from '../domain/repositories/athlete-profile.repository.interface';
import type { MembershipRepository } from '../domain/repositories/membership.repository.interface';
import type { OrganizationRepository } from '../domain/repositories/organization.repository.interface';
import type { UserRepository } from '../domain/repositories/user.repository.interface';
import { AthleteReadScopeService } from '../domain/services/athlete-read-scope.service';
import { RolePolicyService } from '../domain/services/role-policy.service';
import { aMembership, anAthleteProfile, anOrganization, aUser } from '../testing/iam.fixtures';
import { IamFacade } from './iam.facade';

function setup() {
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

  const orgRepo: jest.Mocked<OrganizationRepository> = {
    findById: jest.fn(),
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

  const facade = new IamFacade(
    userRepo,
    athleteProfileRepo,
    orgRepo,
    membershipRepo,
    new RolePolicyService(),
    new AthleteReadScopeService(),
  );

  return { facade, userRepo, athleteProfileRepo, orgRepo, membershipRepo };
}

describe('IamFacade', () => {
  it('[IAM-FAC-01] should map summaries cleanly for getAuthContext, getUserSummary, getAthleteProfile*, and getOrganization', async () => {
    const { facade, userRepo, athleteProfileRepo, orgRepo } = setup();
    const user = aUser();
    const profile = anAthleteProfile({ userId: user.id });
    const org = anOrganization();

    userRepo.findAuthContext.mockResolvedValue({
      userId: user.id,
      email: user.email,
      isActive: true,
      athleteProfileId: profile.id,
    });
    userRepo.findById.mockResolvedValue(user);
    athleteProfileRepo.findByIds.mockResolvedValue([
      {
        id: profile.id,
        userId: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        birthDate: profile.birthDate,
        gender: Gender.FEMALE,
        category: profile.category,
      },
    ]);
    athleteProfileRepo.findByUserId.mockResolvedValue(profile);
    orgRepo.findById.mockResolvedValue(org);

    await expect(facade.getAuthContext(user.id)).resolves.toEqual({
      userId: user.id,
      email: user.email,
      isActive: true,
      athleteProfileId: profile.id,
    });
    await expect(facade.getUserSummary(user.id)).resolves.toEqual({
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isActive: true,
    });
    await expect(facade.getAthleteProfile(profile.id)).resolves.toEqual(
      expect.objectContaining({ id: profile.id, firstName: 'Mariana' }),
    );
    await expect(facade.getAthleteProfileByUserId(user.id)).resolves.toEqual(
      expect.objectContaining({ id: profile.id, userId: user.id }),
    );
    await expect(facade.getOrganization(org.id)).resolves.toEqual({
      id: org.id,
      name: org.name,
      type: org.type,
      city: org.city,
      isActive: org.isActive,
    });

    userRepo.findById.mockResolvedValueOnce(null);
    athleteProfileRepo.findByIds.mockResolvedValueOnce([]);
    athleteProfileRepo.findByUserId.mockResolvedValueOnce(null);
    orgRepo.findById.mockResolvedValueOnce(null);
    await expect(facade.getUserSummary('missing')).resolves.toBeNull();
    await expect(facade.getAthleteProfile('missing')).resolves.toBeNull();
    await expect(facade.getAthleteProfileByUserId('missing')).resolves.toBeNull();
    await expect(facade.getOrganization('missing')).resolves.toBeNull();
  });

  it('[IAM-FAC-02] should short-circuit getAthleteProfiles([]) without querying repository', async () => {
    const { facade, athleteProfileRepo } = setup();

    await expect(facade.getAthleteProfiles([])).resolves.toEqual([]);
    expect(athleteProfileRepo.findByIds).not.toHaveBeenCalled();
  });

  it('[IAM-FAC-03] [IAM-FAC-04] [IAM-FAC-05] should resolve getOrganizationAccess with roles, empty roles, or null when missing/inactive', async () => {
    const { facade, orgRepo, membershipRepo } = setup();
    const org = anOrganization();
    orgRepo.findById.mockResolvedValue(org);
    membershipRepo.findActiveByUserAndOrg.mockResolvedValueOnce([
      aMembership({ role: MembershipRole.COACH }),
    ]);

    await expect(facade.getOrganizationAccess('u1', org.id)).resolves.toEqual({
      organizationId: org.id,
      organizationType: org.type,
      roles: [MembershipRole.COACH],
    });

    membershipRepo.findActiveByUserAndOrg.mockResolvedValueOnce([]);
    await expect(facade.getOrganizationAccess('u2', org.id)).resolves.toEqual({
      organizationId: org.id,
      organizationType: org.type,
      roles: [],
    });

    orgRepo.findById.mockResolvedValueOnce(null);
    await expect(facade.getOrganizationAccess('u1', 'missing')).resolves.toBeNull();
  });

  it('[IAM-FAC-06] should short-circuit canManageAthlete=true for owner without querying staff organizations', async () => {
    const { facade, athleteProfileRepo, membershipRepo } = setup();
    const profile = anAthleteProfile({ userId: 'owner-user' });
    athleteProfileRepo.findById.mockResolvedValue(profile);

    await expect(facade.canManageAthlete('owner-user', profile.id)).resolves.toBe(true);
    expect(membershipRepo.findSharedStaffOrganizations).not.toHaveBeenCalled();
  });

  it('[IAM-FAC-07] [IAM-FAC-08] should resolve canManageAthlete for shared staff, unrelated user, revoked staff, or missing profile', async () => {
    const { facade, athleteProfileRepo, membershipRepo } = setup();
    const profile = anAthleteProfile({ userId: 'ath-user' });
    athleteProfileRepo.findById.mockResolvedValue(profile);

    membershipRepo.findSharedStaffOrganizations.mockResolvedValueOnce([
      { organizationId: 'club-1', organizationType: OrganizationType.CLUB },
    ]);
    await expect(facade.canManageAthlete('coach-user', profile.id)).resolves.toBe(true);

    membershipRepo.findSharedStaffOrganizations.mockResolvedValueOnce([]);
    await expect(facade.canManageAthlete('revoked-coach', profile.id)).resolves.toBe(false);

    athleteProfileRepo.findById.mockResolvedValueOnce(null);
    await expect(facade.canManageAthlete('coach-user', 'missing')).resolves.toBe(false);
  });

  it('[IAM-FAC-09] [IAM-FAC-10] [IAM-FAC-11] should resolve getAthleteReadScope and canReadAthleteRecord respecting SELECTION > CLUB', async () => {
    const { facade, athleteProfileRepo, membershipRepo } = setup();
    const profile = anAthleteProfile({ userId: 'ath-user' });
    athleteProfileRepo.findById.mockResolvedValue(profile);

    membershipRepo.findSharedStaffOrganizations.mockResolvedValueOnce([
      { organizationId: 'sel-1', organizationType: OrganizationType.SELECTION },
    ]);
    const scope = await facade.getAthleteReadScope('sel-coach', profile.id);
    expect(scope).toEqual({
      kind: 'STAFF',
      allOrigins: true,
      originOrganizationIds: ['sel-1'],
    });

    membershipRepo.findSharedStaffOrganizations.mockResolvedValueOnce([
      { organizationId: 'club-1', organizationType: OrganizationType.CLUB },
    ]);
    await expect(
      facade.canReadAthleteRecord('club-coach', profile.id, {
        visibility: Visibility.ORGANIZATION,
        originOrganizationId: 'club-2',
      }),
    ).resolves.toBe(false);

    athleteProfileRepo.findById.mockResolvedValueOnce(null);
    await expect(facade.getAthleteReadScope('any', 'missing')).resolves.toEqual({
      kind: 'NONE',
    });
  });

  it('[IAM-FAC-12] should delegate getActiveRoles, isStaffOf, isActiveAthleteOf, listActiveAthleteProfileIds and isStaffOfAthlete', async () => {
    const { facade, membershipRepo } = setup();
    membershipRepo.findActiveByUserAndOrg.mockResolvedValue([
      aMembership({ role: MembershipRole.COACH }),
    ]);
    membershipRepo.isActiveAthleteOf.mockResolvedValue(true);
    membershipRepo.listActiveAthleteProfileIds.mockResolvedValue(['ath-1', 'ath-2']);
    membershipRepo.findSharedStaffOrganizations.mockResolvedValue([
      { organizationId: 'org-1', organizationType: OrganizationType.CLUB },
    ]);

    await expect(facade.getActiveRoles('u1', 'org-1')).resolves.toEqual([
      MembershipRole.COACH,
    ]);
    await expect(facade.isStaffOf('u1', 'org-1')).resolves.toBe(true);
    await expect(facade.isActiveAthleteOf('ath-1', 'org-1')).resolves.toBe(true);
    await expect(facade.listActiveAthleteProfileIds('org-1')).resolves.toEqual([
      'ath-1',
      'ath-2',
    ]);
    await expect(facade.isStaffOfAthlete('u1', 'ath-1')).resolves.toBe(true);
  });
});
