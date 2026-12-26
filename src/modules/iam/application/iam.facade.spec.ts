import { Visibility } from '../../../shared/domain/visibility.enum';
import { Gender } from '../domain/enums/gender.enum';
import { MembershipRole } from '../domain/enums/membership-role.enum';
import { OrganizationType } from '../domain/enums/organization-type.enum';
import { IamFacade } from './iam.facade';
import type { AccessControlService } from './services/access-control.service';
import type { AthleteProfileService } from './services/athlete-profile.service';
import type { OrganizationService } from './services/organization.service';
import type { UserService } from './services/user.service';

function setup() {
  const userService: jest.Mocked<Pick<UserService, 'getAuthContext' | 'getUserSummary'>> = {
    getAuthContext: jest.fn(),
    getUserSummary: jest.fn(),
  };

  const athleteProfileService: jest.Mocked<
    Pick<
      AthleteProfileService,
      'findSummaryById' | 'findSummaryByUserId' | 'findSummariesByIds'
    >
  > = {
    findSummaryById: jest.fn(),
    findSummaryByUserId: jest.fn(),
    findSummariesByIds: jest.fn(),
  };

  const organizationService: jest.Mocked<Pick<OrganizationService, 'findSummaryById'>> = {
    findSummaryById: jest.fn(),
  };

  const accessControlService: jest.Mocked<
    Pick<
      AccessControlService,
      | 'getOrganizationAccess'
      | 'getActiveRoles'
      | 'isStaffOf'
      | 'isActiveAthleteOf'
      | 'listActiveAthleteProfileIds'
      | 'isStaffOfAthlete'
      | 'canManageAthlete'
      | 'getAthleteReadScope'
      | 'canReadAthleteRecord'
    >
  > = {
    getOrganizationAccess: jest.fn(),
    getActiveRoles: jest.fn(),
    isStaffOf: jest.fn(),
    isActiveAthleteOf: jest.fn(),
    listActiveAthleteProfileIds: jest.fn(),
    isStaffOfAthlete: jest.fn(),
    canManageAthlete: jest.fn(),
    getAthleteReadScope: jest.fn(),
    canReadAthleteRecord: jest.fn(),
  };

  const facade = new IamFacade(
    userService as unknown as UserService,
    athleteProfileService as unknown as AthleteProfileService,
    organizationService as unknown as OrganizationService,
    accessControlService as unknown as AccessControlService,
  );

  return {
    facade,
    userService,
    athleteProfileService,
    organizationService,
    accessControlService,
  };
}

describe('IamFacade (strict Application Service delegation)', () => {
  it('[IAM-FAC-01] [IAM-FAC-02] should delegate user, athleteProfile and organization summary lookups strictly to Application Services', async () => {
    const { facade, userService, athleteProfileService, organizationService } = setup();
    const profileSummary = {
      id: 'ath-1',
      userId: 'u1',
      firstName: 'Mariana',
      lastName: 'Pajon',
      birthDate: '1991-10-10',
      gender: Gender.FEMALE,
      category: 'Elite',
    };

    userService.getAuthContext.mockResolvedValue({
      userId: 'u1',
      email: 'mariana@bmx.co',
      isActive: true,
      athleteProfileId: 'ath-1',
    });
    userService.getUserSummary.mockResolvedValue({
      id: 'u1',
      email: 'mariana@bmx.co',
      firstName: 'Mariana',
      lastName: 'Pajon',
      isActive: true,
    });
    athleteProfileService.findSummaryById.mockResolvedValue(profileSummary);
    athleteProfileService.findSummaryByUserId.mockResolvedValue(profileSummary);
    athleteProfileService.findSummariesByIds.mockResolvedValue([profileSummary]);
    organizationService.findSummaryById.mockResolvedValue({
      id: 'org-1',
      name: 'Club BMX',
      type: OrganizationType.CLUB,
      city: 'Medellín',
      isActive: true,
    });

    await expect(facade.getAuthContext('u1')).resolves.toEqual(
      expect.objectContaining({ userId: 'u1' }),
    );
    await expect(facade.getUserSummary('u1')).resolves.toEqual(
      expect.objectContaining({ id: 'u1' }),
    );
    await expect(facade.getAthleteProfile('ath-1')).resolves.toEqual(profileSummary);
    await expect(facade.getAthleteProfileByUserId('u1')).resolves.toEqual(profileSummary);
    await expect(facade.getAthleteProfiles(['ath-1'])).resolves.toEqual([profileSummary]);
    await expect(facade.getOrganization('org-1')).resolves.toEqual(
      expect.objectContaining({ id: 'org-1' }),
    );

    expect(userService.getAuthContext).toHaveBeenCalledWith('u1');
    expect(userService.getUserSummary).toHaveBeenCalledWith('u1');
    expect(athleteProfileService.findSummaryById).toHaveBeenCalledWith('ath-1');
    expect(athleteProfileService.findSummaryByUserId).toHaveBeenCalledWith('u1');
    expect(athleteProfileService.findSummariesByIds).toHaveBeenCalledWith(['ath-1']);
    expect(organizationService.findSummaryById).toHaveBeenCalledWith('org-1');
  });

  it('[IAM-FAC-03..12] should delegate all RBAC, organization access and SELECTION > CLUB scope checks to AccessControlService', async () => {
    const { facade, accessControlService } = setup();

    accessControlService.getOrganizationAccess.mockResolvedValue({
      organizationId: 'org-1',
      organizationType: OrganizationType.CLUB,
      roles: [MembershipRole.COACH],
    });
    accessControlService.getActiveRoles.mockResolvedValue([MembershipRole.COACH]);
    accessControlService.isStaffOf.mockResolvedValue(true);
    accessControlService.isActiveAthleteOf.mockResolvedValue(true);
    accessControlService.listActiveAthleteProfileIds.mockResolvedValue(['ath-1']);
    accessControlService.isStaffOfAthlete.mockResolvedValue(true);
    accessControlService.canManageAthlete.mockResolvedValue(true);
    accessControlService.getAthleteReadScope.mockResolvedValue({ kind: 'OWNER' });
    accessControlService.canReadAthleteRecord.mockResolvedValue(true);

    await expect(facade.getOrganizationAccess('u1', 'org-1')).resolves.toEqual({
      organizationId: 'org-1',
      organizationType: OrganizationType.CLUB,
      roles: [MembershipRole.COACH],
    });
    await expect(facade.getActiveRoles('u1', 'org-1')).resolves.toEqual([
      MembershipRole.COACH,
    ]);
    await expect(facade.isStaffOf('u1', 'org-1')).resolves.toBe(true);
    await expect(facade.isActiveAthleteOf('ath-1', 'org-1')).resolves.toBe(true);
    await expect(facade.listActiveAthleteProfileIds('org-1')).resolves.toEqual(['ath-1']);
    await expect(facade.isStaffOfAthlete('u1', 'ath-1')).resolves.toBe(true);
    await expect(facade.canManageAthlete('u1', 'ath-1')).resolves.toBe(true);
    await expect(facade.getAthleteReadScope('u1', 'ath-1')).resolves.toEqual({
      kind: 'OWNER',
    });
    await expect(
      facade.canReadAthleteRecord('u1', 'ath-1', {
        visibility: Visibility.ORGANIZATION,
        originOrganizationId: 'org-1',
      }),
    ).resolves.toBe(true);
  });
});
