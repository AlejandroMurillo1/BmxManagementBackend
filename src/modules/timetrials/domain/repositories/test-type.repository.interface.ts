import type { TestType } from '../entities/test-type.entity';

export const TEST_TYPE_REPOSITORY = Symbol('TEST_TYPE_REPOSITORY');

export interface TestTypeRepository {
  findById(id: string): Promise<TestType | null>;
  existsByNameInScope(organizationId: string | null, name: string): Promise<boolean>;
  listAvailableForOrganization(organizationId: string | null): Promise<TestType[]>;
  save(testType: TestType): Promise<void>;
}
