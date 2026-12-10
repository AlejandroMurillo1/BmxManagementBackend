import { aMembership } from '../../../testing/iam.fixtures';
import { OrganizationMembershipOrmEntity } from '../entities/organization-membership.orm-entity';
import { OrganizationMembershipMapper } from './organization-membership.mapper';

describe('OrganizationMembershipMapper', () => {
  it('[IAM-MAP-01] should round-trip OrganizationMembership <-> OrganizationMembershipOrmEntity', () => {
    const domain = aMembership({ updatedBy: '00000000-0000-4000-8000-000000000099' });
    const orm = OrganizationMembershipMapper.toOrm(domain);

    expect(orm).toBeInstanceOf(OrganizationMembershipOrmEntity);
    expect(OrganizationMembershipMapper.toDomain(orm).toSnapshot()).toEqual(domain.toSnapshot());
  });

  it('[IAM-MAP-02] should preserve null updatedBy as null', () => {
    const domain = aMembership({ updatedBy: null });
    const restored = OrganizationMembershipMapper.toDomain(
      OrganizationMembershipMapper.toOrm(domain),
    );

    expect(restored.updatedBy).toBeNull();
  });
});
