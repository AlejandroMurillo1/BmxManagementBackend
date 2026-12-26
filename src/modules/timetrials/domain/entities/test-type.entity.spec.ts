import { TestTypeCategory } from '../enums/test-type-category.enum';
import { TestType } from './test-type.entity';

describe('TestType entity', () => {
  const orgId = '550e8400-e29b-41d4-a716-446655440021';

  it('[TT-TYP-01] should create an organization custom test type with isSystemDefault=false and support global system defaults via restore', () => {
    const customType = TestType.createForOrganization({
      organizationId: orgId,
      name: '  Sprint Recta 30m  ',
      category: TestTypeCategory.SPRINT,
      distanceMeters: 30,
    });

    expect(customType.id).toBeDefined();
    expect(customType.organizationId).toBe(orgId);
    expect(customType.name).toBe('Sprint Recta 30m');
    expect(customType.category).toBe(TestTypeCategory.SPRINT);
    expect(customType.distanceMeters).toBe(30);
    expect(customType.isSystemDefault).toBe(false);
    expect(customType.isGlobal()).toBe(false);
    expect(TestType.restore(customType.toSnapshot()).toSnapshot()).toEqual(
      customType.toSnapshot(),
    );

    const withoutDistance = TestType.createForOrganization({
      organizationId: orgId,
      name: 'Vuelta Técnica',
      category: TestTypeCategory.FULL_LAP,
    });
    expect(withoutDistance.distanceMeters).toBeNull();

    const globalSeeded = TestType.restore({
      id: '30000000-0000-4000-8000-000000000001',
      organizationId: null,
      name: 'Vuelta Completa',
      category: TestTypeCategory.FULL_LAP,
      distanceMeters: null,
      isSystemDefault: true,
    });
    expect(globalSeeded.isGlobal()).toBe(true);
    expect(globalSeeded.isSystemDefault).toBe(true);
  });

  it('[TT-TYP-02] should reject blank organizationId, name < 2 or > 80 chars, and distanceMeters outside 1..2000', () => {
    expect(() =>
      TestType.createForOrganization({
        organizationId: '  ',
        name: 'Holeshot Club',
        category: TestTypeCategory.HOLESHOT,
      }),
    ).toThrow(expect.objectContaining({ code: 'INVALID_TEST_TYPE' }));

    expect(() =>
      TestType.createForOrganization({
        organizationId: orgId,
        name: 'H',
        category: TestTypeCategory.HOLESHOT,
      }),
    ).toThrow(expect.objectContaining({ code: 'INVALID_TEST_TYPE' }));

    expect(() =>
      TestType.createForOrganization({
        organizationId: orgId,
        name: 'x'.repeat(81),
        category: TestTypeCategory.HOLESHOT,
      }),
    ).toThrow(expect.objectContaining({ code: 'INVALID_TEST_TYPE' }));

    for (const badDist of [0, -10, 2001, 45.5, Number.NaN]) {
      expect(() =>
        TestType.createForOrganization({
          organizationId: orgId,
          name: 'Holeshot Club',
          category: TestTypeCategory.HOLESHOT,
          distanceMeters: badDist,
        }),
      ).toThrow(expect.objectContaining({ code: 'INVALID_TEST_TYPE' }));
    }
  });
});
