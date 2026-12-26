import { anOrganization } from '../../../testing/iam.fixtures';
import { OrganizationOrmEntity } from '../entities/organization.orm-entity';
import { OrganizationMapper } from './organization.mapper';

describe('OrganizationMapper', () => {
  it('[IAM-MAP-01] should round-trip Organization <-> OrganizationOrmEntity', () => {
    const domain = anOrganization();
    const orm = OrganizationMapper.toOrm(domain);

    expect(orm).toBeInstanceOf(OrganizationOrmEntity);
    expect(OrganizationMapper.toDomain(orm).toSnapshot()).toEqual(domain.toSnapshot());
  });

  it('[IAM-MAP-02] should preserve null city as null', () => {
    const domain = anOrganization({ city: null });
    const restored = OrganizationMapper.toDomain(OrganizationMapper.toOrm(domain));

    expect(restored.city).toBeNull();
  });
});
