import { TestTypeCategory } from '../../../domain/enums/test-type-category.enum';
import { aTestType } from '../../../testing/timetrials.fixtures';
import { TestTypeMapper } from './test-type.mapper';

describe('TestTypeMapper', () => {
  it('should round-trip global and organization TestType entities', () => {
    const globalType = aTestType({
      organizationId: null,
      distanceMeters: null,
      isSystemDefault: true,
    });
    expect(TestTypeMapper.toDomain(TestTypeMapper.toOrm(globalType)).toSnapshot()).toEqual(
      globalType.toSnapshot(),
    );

    const orgType = aTestType({
      organizationId: '550e8400-e29b-41d4-a716-446655440021',
      category: TestTypeCategory.SPRINT,
      distanceMeters: 40,
      isSystemDefault: false,
    });
    expect(TestTypeMapper.toDomain(TestTypeMapper.toOrm(orgType)).toSnapshot()).toEqual(
      orgType.toSnapshot(),
    );
  });
});
