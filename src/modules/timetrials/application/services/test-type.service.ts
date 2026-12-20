import { Inject, Injectable } from '@nestjs/common';
import { IamFacade } from '../../../iam';
import {
  type CreateOrganizationTestTypeInput,
  TestType,
} from '../../domain/entities/test-type.entity';
import { TimetrialsErrors } from '../../domain/errors/timetrials.errors';
import {
  TEST_TYPE_REPOSITORY,
  type TestTypeRepository,
} from '../../domain/repositories/test-type.repository.interface';
import type { TestTypeSummary } from '../timetrials.facade.types';
import type { TestTypeView } from '../views/test-type.view';

@Injectable()
export class TestTypeService {
  constructor(
    @Inject(TEST_TYPE_REPOSITORY)
    private readonly testTypeRepo: TestTypeRepository,
    private readonly iamFacade: IamFacade,
  ) {}

  async createOrganizationTestType(
    actorUserId: string,
    input: CreateOrganizationTestTypeInput,
  ): Promise<TestTypeView> {
    const isStaff = await this.iamFacade.isStaffOf(actorUserId, input.organizationId);
    if (!isStaff) {
      throw TimetrialsErrors.insufficientOrgRole();
    }

    const testType = TestType.createForOrganization(input);
    const alreadyExists = await this.testTypeRepo.existsByNameInScope(
      testType.organizationId,
      testType.name,
    );
    if (alreadyExists) {
      throw TimetrialsErrors.testTypeAlreadyExists();
    }

    await this.testTypeRepo.save(testType);
    return testType.toSnapshot();
  }

  async listAvailableTestTypes(
    actorUserId: string,
    organizationId?: string,
  ): Promise<TestTypeView[]> {
    if (organizationId !== undefined) {
      const roles = await this.iamFacade.getActiveRoles(actorUserId, organizationId);
      if (roles.length === 0) {
        throw TimetrialsErrors.insufficientOrgRole();
      }
    }

    const testTypes = await this.testTypeRepo.listAvailableForOrganization(
      organizationId ?? null,
    );
    return testTypes.map((tt) => tt.toSnapshot());
  }

  async findTestTypeSummaryById(testTypeId: string): Promise<TestTypeSummary | null> {
    const testType = await this.testTypeRepo.findById(testTypeId);
    return testType ? testType.toSnapshot() : null;
  }
}
