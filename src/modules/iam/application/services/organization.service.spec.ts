import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { PassthroughUnitOfWork } from '../../../../shared/testing/passthrough-unit-of-work';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { MembershipStatus } from '../../domain/enums/membership-status.enum';
import { OrganizationType } from '../../domain/enums/organization-type.enum';
import type { MembershipRepository } from '../../domain/repositories/membership.repository.interface';
import type { OrganizationRepository } from '../../domain/repositories/organization.repository.interface';
import { anOrganization } from '../../testing/iam.fixtures';
import { OrganizationService } from './organization.service';

function setup() {
  const clock = new FixedClock('2026-01-15T12:00:00.000Z');
  const uow = new PassthroughUnitOfWork();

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

  return {
    service: new OrganizationService(orgRepo, membershipRepo, uow, clock),
    orgRepo,
    membershipRepo,
  };
}

describe('OrganizationService', () => {
  const creatorId = '00000000-0000-4000-8000-000000000001';

  it('[IAM-ORGS-01] should create Organization and PRESIDENT ACTIVE membership for creator in one UnitOfWork', async () => {
    const { service, orgRepo, membershipRepo } = setup();

    const view = await service.create(creatorId, {
      name: 'Club BMX Cali',
      type: OrganizationType.CLUB,
      city: 'Cali',
    });

    expect(orgRepo.save).toHaveBeenCalledTimes(1);
    expect(membershipRepo.save).toHaveBeenCalledTimes(1);
    const savedMembership = membershipRepo.save.mock.calls[0]?.[0];
    expect(savedMembership?.userId).toBe(creatorId);
    expect(savedMembership?.organizationId).toBe(view.id);
    expect(savedMembership?.role).toBe(MembershipRole.PRESIDENT);
    expect(savedMembership?.status).toBe(MembershipStatus.ACTIVE);
  });

  it('[IAM-ORGS-02] should propagate error when saving initial membership fails inside UnitOfWork', async () => {
    const { service, membershipRepo } = setup();
    membershipRepo.save.mockRejectedValueOnce(new Error('db write failed'));

    await expect(
      service.create(creatorId, { name: 'Club BMX', type: OrganizationType.CLUB }),
    ).rejects.toThrow('db write failed');
  });

  it('[IAM-ORGS-03] should list active organizations of user with grouped roles', async () => {
    const { service, membershipRepo } = setup();
    const org = anOrganization();
    membershipRepo.findActiveOrganizationsOfUser.mockResolvedValue([
      { organization: org, roles: [MembershipRole.PRESIDENT] },
    ]);

    const list = await service.listMine(creatorId);

    expect(list).toHaveLength(1);
    expect(list[0]?.organization.id).toBe(org.id);
    expect(list[0]?.roles).toEqual([MembershipRole.PRESIDENT]);
  });

  it('[IAM-ORGS-04] should return empty array for autonomous athlete with 0 memberships', async () => {
    const { service, membershipRepo } = setup();
    membershipRepo.findActiveOrganizationsOfUser.mockResolvedValue([]);

    await expect(service.listMine(creatorId)).resolves.toEqual([]);
  });

  it('[IAM-ORGS-05] should return organization by id and paginated members list', async () => {
    const { service, orgRepo, membershipRepo } = setup();
    const org = anOrganization();
    orgRepo.findById.mockResolvedValue(org);
    membershipRepo.listByOrganization.mockResolvedValue({
      total: 1,
      items: [
        {
          membershipId: 'm1',
          userId: creatorId,
          email: 'pres@bmx.co',
          firstName: 'Pres',
          lastName: 'One',
          athleteProfileId: null,
          role: MembershipRole.PRESIDENT,
          status: MembershipStatus.ACTIVE,
          joinedAt: new Date('2026-01-15T12:00:00.000Z'),
        },
      ],
    });

    const orgView = await service.getById(org.id);
    expect(orgView.id).toBe(org.id);

    const page = await service.listMembers(
      org.id,
      { status: MembershipStatus.ACTIVE },
      { limit: 20, offset: 0 },
    );
    expect(page.total).toBe(1);
    expect(page.limit).toBe(20);
    expect(page.offset).toBe(0);
    expect(page.items).toHaveLength(1);
  });

  it('[IAM-ORGS-06] should throw ORGANIZATION_NOT_FOUND when organization does not exist and return null on findSummaryById', async () => {
    const { service, orgRepo } = setup();
    const org = anOrganization();
    orgRepo.findById.mockResolvedValueOnce(null);

    await expect(service.getById('missing')).rejects.toMatchObject({
      code: 'ORGANIZATION_NOT_FOUND',
    });

    orgRepo.findById.mockResolvedValueOnce(org);
    await expect(service.findSummaryById(org.id)).resolves.toEqual({
      id: org.id,
      name: org.name,
      type: org.type,
      city: org.city,
      isActive: org.isActive,
    });

    orgRepo.findById.mockResolvedValueOnce(null);
    await expect(service.findSummaryById('missing')).resolves.toBeNull();
  });
});
