import { Organization } from '../../../domain/entities/organization.entity';
import { OrganizationOrmEntity } from '../entities/organization.orm-entity';

export class OrganizationMapper {
  static toDomain(orm: OrganizationOrmEntity): Organization {
    return Organization.restore({
      id: orm.id,
      name: orm.name,
      type: orm.type,
      city: orm.city ?? null,
      isActive: orm.isActive,
      createdBy: orm.createdBy,
      createdAt: orm.createdAt,
    });
  }

  static toOrm(domain: Organization): OrganizationOrmEntity {
    const snap = domain.toSnapshot();
    const orm = new OrganizationOrmEntity();
    orm.id = snap.id;
    orm.name = snap.name;
    orm.type = snap.type;
    orm.city = snap.city;
    orm.isActive = snap.isActive;
    orm.createdBy = snap.createdBy;
    orm.createdAt = snap.createdAt;
    return orm;
  }
}
