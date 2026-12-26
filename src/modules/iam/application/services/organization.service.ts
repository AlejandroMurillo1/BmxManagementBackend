import { Inject, Injectable } from '@nestjs/common';
import type { Paginated } from '../../../../shared/application/paginated';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/application/unit-of-work.port';
import { CLOCK, type Clock } from '../../../../shared/domain/clock';
import { OrganizationMembership } from '../../domain/entities/organization-membership.entity';
import { Organization } from '../../domain/entities/organization.entity';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import type { OrganizationType } from '../../domain/enums/organization-type.enum';
import { IamErrors } from '../../domain/errors/iam.errors';
import {
  type ListMembersFilter,
  MEMBERSHIP_REPOSITORY,
  type MembershipRepository,
} from '../../domain/repositories/membership.repository.interface';
import {
  ORGANIZATION_REPOSITORY,
  type OrganizationRepository,
} from '../../domain/repositories/organization.repository.interface';
import type { OrganizationSummary } from '../iam.facade.types';
import type { MemberView } from '../views/membership.view';
import type { OrganizationView, UserOrganizationView } from '../views/organization.view';

export interface CreateOrganizationServiceInput {
  name: string;
  type: OrganizationType;
  city?: string | null;
}

@Injectable()
export class OrganizationService {
  constructor(
    @Inject(ORGANIZATION_REPOSITORY) private readonly orgRepo: OrganizationRepository,
    @Inject(MEMBERSHIP_REPOSITORY) private readonly membershipRepo: MembershipRepository,
    @Inject(UNIT_OF_WORK) private readonly uow: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async create(
    creatorUserId: string,
    input: CreateOrganizationServiceInput,
  ): Promise<OrganizationView> {
    const organization = Organization.create(
      {
        name: input.name,
        type: input.type,
        city: input.city,
        createdBy: creatorUserId,
      },
      this.clock,
    );

    const presidentMembership = OrganizationMembership.create(
      {
        userId: creatorUserId,
        organizationId: organization.id,
        role: MembershipRole.PRESIDENT,
      },
      this.clock,
    );

    await this.uow.run(async () => {
      await this.orgRepo.save(organization);
      await this.membershipRepo.save(presidentMembership);
    });

    return organization.toSnapshot();
  }

  async listMine(userId: string): Promise<UserOrganizationView[]> {
    const entries = await this.membershipRepo.findActiveOrganizationsOfUser(userId);
    return entries.map((entry) => ({
      organization: entry.organization.toSnapshot(),
      roles: entry.roles,
    }));
  }

  async getById(organizationId: string): Promise<OrganizationView> {
    const org = await this.orgRepo.findById(organizationId);
    if (!org) {
      throw IamErrors.organizationNotFound();
    }
    return org.toSnapshot();
  }

  async findSummaryById(organizationId: string): Promise<OrganizationSummary | null> {
    const org = await this.orgRepo.findById(organizationId);
    if (!org) {
      return null;
    }
    return {
      id: org.id,
      name: org.name,
      type: org.type,
      city: org.city,
      isActive: org.isActive,
    };
  }

  async listMembers(
    organizationId: string,
    filter: ListMembersFilter,
    page: { limit: number; offset: number },
  ): Promise<Paginated<MemberView>> {
    const { items, total } = await this.membershipRepo.listByOrganization(
      organizationId,
      filter,
      page,
    );

    return {
      items,
      total,
      limit: page.limit,
      offset: page.offset,
    };
  }
}
