import { type IamFacade, MembershipRole } from '../../../iam';
import { TestTypeCategory } from '../../domain/enums/test-type-category.enum';
import type { TestTypeRepository } from '../../domain/repositories/test-type.repository.interface';
import { aTestType } from '../../testing/timetrials.fixtures';
import { TestTypeService } from './test-type.service';

function setup() {
  const testTypeRepo: jest.Mocked<TestTypeRepository> = {
    findById: jest.fn(),
    existsByNameInScope: jest.fn(),
    listAvailableForOrganization: jest.fn(),
    save: jest.fn(),
  };

  const iamFacade: jest.Mocked<Pick<IamFacade, 'isStaffOf' | 'getActiveRoles'>> = {
    isStaffOf: jest.fn(),
    getActiveRoles: jest.fn(),
  };

  const service = new TestTypeService(
    testTypeRepo,
    iamFacade as unknown as IamFacade,
  );
  return { service, testTypeRepo, iamFacade };
}

describe('TestTypeService', () => {
  const orgId = '550e8400-e29b-41d4-a716-446655440021';
  const coachUserId = '550e8400-e29b-41d4-a716-446655440001';
  const athleteUserId = '550e8400-e29b-41d4-a716-446655440002';

  it('[TT-TT-01] should create custom organization test type for staff and reject non-staff (403) or duplicate name in org (409)', async () => {
    const { service, testTypeRepo, iamFacade } = setup();

    // Non-staff rejected with INSUFFICIENT_ORG_ROLE
    iamFacade.isStaffOf.mockResolvedValueOnce(false);
    await expect(
      service.createOrganizationTestType(athleteUserId, {
        organizationId: orgId,
        name: 'Sprint 30m',
        category: TestTypeCategory.SPRINT,
        distanceMeters: 30,
      }),
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_ORG_ROLE' });

    // Staff creates unique test type
    iamFacade.isStaffOf.mockResolvedValueOnce(true);
    testTypeRepo.existsByNameInScope.mockResolvedValueOnce(false);
    const created = await service.createOrganizationTestType(coachUserId, {
      organizationId: orgId,
      name: '  Sprint 30m  ',
      category: TestTypeCategory.SPRINT,
      distanceMeters: 30,
    });

    expect(testTypeRepo.existsByNameInScope).toHaveBeenCalledWith(orgId, 'Sprint 30m');
    expect(testTypeRepo.save).toHaveBeenCalledTimes(1);
    expect(created.organizationId).toBe(orgId);
    expect(created.isSystemDefault).toBe(false);

    // Duplicate name in same org -> 409 TEST_TYPE_ALREADY_EXISTS
    iamFacade.isStaffOf.mockResolvedValueOnce(true);
    testTypeRepo.existsByNameInScope.mockResolvedValueOnce(true);
    await expect(
      service.createOrganizationTestType(coachUserId, {
        organizationId: orgId,
        name: 'sprint 30m',
        category: TestTypeCategory.SPRINT,
      }),
    ).rejects.toMatchObject({ code: 'TEST_TYPE_ALREADY_EXISTS' });
  });

  it('[TT-TT-02] should list global + org test types for active members, reject non-members (403), list globals when org omitted, and resolve findTestTypeSummaryById', async () => {
    const { service, testTypeRepo, iamFacade } = setup();
    const globalType = aTestType();

    // Without organizationId -> globals only
    testTypeRepo.listAvailableForOrganization.mockResolvedValueOnce([globalType]);
    const globals = await service.listAvailableTestTypes(athleteUserId);
    expect(testTypeRepo.listAvailableForOrganization).toHaveBeenCalledWith(null);
    expect(globals).toHaveLength(1);

    // With organizationId as active member
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.ATHLETE]);
    testTypeRepo.listAvailableForOrganization.mockResolvedValueOnce([globalType]);
    const forOrg = await service.listAvailableTestTypes(athleteUserId, orgId);
    expect(testTypeRepo.listAvailableForOrganization).toHaveBeenCalledWith(orgId);
    expect(forOrg).toHaveLength(1);

    // Non-member -> 403 INSUFFICIENT_ORG_ROLE
    iamFacade.getActiveRoles.mockResolvedValueOnce([]);
    await expect(
      service.listAvailableTestTypes(athleteUserId, orgId),
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_ORG_ROLE' });

    // Summary lookup
    testTypeRepo.findById.mockResolvedValueOnce(globalType);
    expect(await service.findTestTypeSummaryById(globalType.id)).toEqual(
      globalType.toSnapshot(),
    );
    testTypeRepo.findById.mockResolvedValueOnce(null);
    expect(await service.findTestTypeSummaryById('missing')).toBeNull();
  });
});
