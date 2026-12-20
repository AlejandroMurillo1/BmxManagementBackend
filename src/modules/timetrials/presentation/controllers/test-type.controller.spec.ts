import type { AuthenticatedUser } from '../../../iam';
import type { TestTypeService } from '../../application/services/test-type.service';
import type { TestTypeView } from '../../application/views/test-type.view';
import { TestTypeCategory } from '../../domain/enums/test-type-category.enum';
import { TestTypeController } from './test-type.controller';

describe('TestTypeController', () => {
  const actor: AuthenticatedUser = {
    userId: '550e8400-e29b-41d4-a716-446655440001',
    email: 'coach@club.co',
    athleteProfileId: null,
  };

  const sampleView: TestTypeView = {
    id: '550e8400-0000-4000-8000-000000000071',
    organizationId: '550e8400-e29b-41d4-a716-446655440021',
    name: 'Sprint 30m',
    category: TestTypeCategory.SPRINT,
    distanceMeters: 30,
    isSystemDefault: false,
  };

  function setup() {
    const testTypeService: jest.Mocked<
      Pick<TestTypeService, 'listAvailableTestTypes' | 'createOrganizationTestType'>
    > = {
      listAvailableTestTypes: jest.fn(),
      createOrganizationTestType: jest.fn(),
    };
    const controller = new TestTypeController(
      testTypeService as unknown as TestTypeService,
    );
    return { controller, testTypeService };
  }

  it('should delegate listAvailableTestTypes and createOrganizationTestType mapping TestTypeView to TestTypeResponseDto', async () => {
    const { controller, testTypeService } = setup();
    testTypeService.listAvailableTestTypes.mockResolvedValueOnce([sampleView]);
    testTypeService.createOrganizationTestType.mockResolvedValueOnce(sampleView);

    const listed = await controller.listAvailableTestTypes(actor, {
      organizationId: sampleView.organizationId ?? undefined,
    });
    expect(testTypeService.listAvailableTestTypes).toHaveBeenCalledWith(
      actor.userId,
      sampleView.organizationId,
    );
    expect(listed).toHaveLength(1);

    const created = await controller.createOrganizationTestType(actor, {
      organizationId: sampleView.organizationId!,
      name: sampleView.name,
      category: sampleView.category,
      distanceMeters: sampleView.distanceMeters,
    });
    expect(testTypeService.createOrganizationTestType).toHaveBeenCalledWith(
      actor.userId,
      expect.objectContaining({ name: 'Sprint 30m' }),
    );
    expect(created.id).toBe(sampleView.id);
  });
});
