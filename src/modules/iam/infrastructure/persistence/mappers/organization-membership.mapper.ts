import { OrganizationMembership } from '../../../domain/entities/organization-membership.entity';
import { OrganizationMembershipOrmEntity } from '../entities/organization-membership.orm-entity';

export class OrganizationMembershipMapper {
  static toDomain(orm: OrganizationMembershipOrmEntity): OrganizationMembership {
    return OrganizationMembership.restore({
      id: orm.id,
      userId: orm.userId,
      organizationId: orm.organizationId,
      role: orm.role,
      status: orm.status,
      joinedAt: orm.joinedAt,
      updatedBy: orm.updatedBy ?? null,
    });
  }

  static toOrm(domain: OrganizationMembership): OrganizationMembershipOrmEntity {
    const snap = domain.toSnapshot();
    const orm = new OrganizationMembershipOrmEntity();
    orm.id = snap.id;
    orm.userId = snap.userId;
    orm.organizationId = snap.organizationId;
    orm.role = snap.role;
    orm.status = snap.status;
    orm.joinedAt = snap.joinedAt;
    orm.updatedBy = snap.updatedBy;
    return orm;
  }
}
