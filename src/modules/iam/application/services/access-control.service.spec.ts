import { Visibility } from '../../../../shared/domain/visibility.enum';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { OrganizationType } from '../../domain/enums/organization-type.enum';
import type { AthleteProfileRepository } from '../../domain/repositories/athlete-profile.repository.interface';
import type { MembershipRepository } from '../../domain/repositories/membership.repository.interface';
import type { OrganizationRepository } from '../../domain/repositories/organization.repository.interface';
import { AthleteReadScopeService } from '../../domain/services/athlete-read-scope.service';
import { RolePolicyService } from '../../domain/services/role-policy.service';
import { aMembership, anAthleteProfile, anOrganization } from '../../testing/iam.fixtures';
import { AccessControlService } from './access-control.service';

function setup() {
  const orgRepo: jest.Mocked<OrganizationRepository> = {
    findById: jest.fn(),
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

  const service = new AccessControlService(
    orgRepo,
    athleteProfileRepo,
    membershipRepo,
    new RolePolicyService(),
    new AthleteReadScopeService(),
  );

  return { service, orgRepo, athleteProfileRepo, membershipRepo };
}

describe('AccessControlService', () => {
  it('should resolve getOrganizationAccess with active roles, empty roles, or null when org is missing', async () => {
    const { service, orgRepo, membershipRepo } = setup();
    const org = anOrganization();
    orgRepo.findById.mockResolvedValue(org);
    membershipRepo.findActiveByUserAndOrg.mockResolvedValueOnce([
      aMembership({ role: MembershipRole.COACH }),
    ]);

    await expect(service.getOrganizationAccess('u1', org.id)).resolves.toEqual({
      organizationId: org.id,
      organizationType: org.type,
      roles: [MembershipRole.COACH],
    });

    membershipRepo.findActiveByUserAndOrg.mockResolvedValueOnce([]);
    await expect(service.getOrganizationAccess('u2', org.id)).resolves.toEqual({
      organizationId: org.id,
      organizationType: org.type,
      roles: [],
    });

    orgRepo.findById.mockResolvedValueOnce(null);
    await expect(service.getOrganizationAccess('u1', 'missing')).resolves.toBeNull();
  });

  it('should evaluate getActiveRoles, isStaffOf, isActiveAthleteOf, listActiveAthleteProfileIds and isStaffOfAthlete', async () => {
    const { service, membershipRepo } = setup();
    membershipRepo.findActiveByUserAndOrg.mockResolvedValue([
      aMembership({ role: MembershipRole.COACH }),
    ]);
    membershipRepo.isActiveAthleteOf.mockResolvedValue(true);
    membershipRepo.listActiveAthleteProfileIds.mockResolvedValue(['ath-1']);
    membershipRepo.findSharedStaffOrganizations.mockResolvedValue([
      { organizationId: 'org-1', organizationType: OrganizationType.CLUB },
    ]);

    await expect(service.getActiveRoles('u1', 'org-1')).resolves.toEqual([
      MembershipRole.COACH,
    ]);
    await expect(service.isStaffOf('u1', 'org-1')).resolves.toBe(true);
    await expect(service.isActiveAthleteOf('ath-1', 'org-1')).resolves.toBe(true);
    await expect(service.listActiveAthleteProfileIds('org-1')).resolves.toEqual(['ath-1']);
    await expect(service.isStaffOfAthlete('u1', 'ath-1')).resolves.toBe(true);
  });

  it('should evaluate canManageAthlete for owner, shared staff, revoked staff and missing profile', async () => {
    const { service, athleteProfileRepo, membershipRepo } = setup();
    const profile = anAthleteProfile({ userId: 'owner-1' });
    athleteProfileRepo.findById.mockResolvedValue(profile);

    await expect(service.canManageAthlete('owner-1', profile.id)).resolves.toBe(true);
    expect(membershipRepo.findSharedStaffOrganizations).not.toHaveBeenCalled();

    membershipRepo.findSharedStaffOrganizations.mockResolvedValueOnce([
      { organizationId: 'club-1', organizationType: OrganizationType.CLUB },
    ]);
    await expect(service.canManageAthlete('coach-1', profile.id)).resolves.toBe(true);

    membershipRepo.findSharedStaffOrganizations.mockResolvedValueOnce([]);
    await expect(service.canManageAthlete('revoked-coach', profile.id)).resolves.toBe(false);

    athleteProfileRepo.findById.mockResolvedValueOnce(null);
    await expect(service.canManageAthlete('coach-1', 'missing')).resolves.toBe(false);
  });

  it('should resolve getAthleteReadScope and canReadAthleteRecord respecting SELECTION > CLUB hierarchy', async () => {
    const { service, athleteProfileRepo, membershipRepo } = setup();
    const profile = anAthleteProfile({ userId: 'ath-user' });
    athleteProfileRepo.findById.mockResolvedValue(profile);

    await expect(service.getAthleteReadScope('ath-user', profile.id)).resolves.toEqual({
      kind: 'OWNER',
    });

    membershipRepo.findSharedStaffOrganizations.mockResolvedValueOnce([
      { organizationId: 'sel-1', organizationType: OrganizationType.SELECTION },
    ]);
    await expect(service.getAthleteReadScope('sel-coach', profile.id)).resolves.toEqual({
      kind: 'STAFF',
      allOrigins: true,
      originOrganizationIds: ['sel-1'],
    });

    membershipRepo.findSharedStaffOrganizations.mockResolvedValueOnce([
      { organizationId: 'club-1', organizationType: OrganizationType.CLUB },
    ]);
    await expect(
      service.canReadAthleteRecord('club-coach', profile.id, {
        visibility: Visibility.ORGANIZATION,
        originOrganizationId: 'club-2',
      }),
    ).resolves.toBe(false);

    athleteProfileRepo.findById.mockResolvedValueOnce(null);
    await expect(service.getAthleteReadScope('any', 'missing')).resolves.toEqual({
      kind: 'NONE',
    });
  });
});
