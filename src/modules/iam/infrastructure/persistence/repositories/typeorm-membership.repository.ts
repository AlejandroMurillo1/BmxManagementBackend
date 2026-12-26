import { Injectable } from '@nestjs/common';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { OrganizationMembership } from '../../../domain/entities/organization-membership.entity';
import type { Organization } from '../../../domain/entities/organization.entity';
import type { MembershipRole } from '../../../domain/enums/membership-role.enum';
import { MembershipStatus } from '../../../domain/enums/membership-status.enum';
import type { OrganizationType } from '../../../domain/enums/organization-type.enum';
import type {
  ListMembersFilter,
  MemberRow,
  MembershipRepository,
} from '../../../domain/repositories/membership.repository.interface';
import { OrganizationMembershipOrmEntity } from '../entities/organization-membership.orm-entity';
import { OrganizationOrmEntity } from '../entities/organization.orm-entity';
import { OrganizationMembershipMapper } from '../mappers/organization-membership.mapper';
import { OrganizationMapper } from '../mappers/organization.mapper';

@Injectable()
export class TypeOrmMembershipRepository implements MembershipRepository {
  constructor(private readonly tem: TransactionalEntityManager) {}

  async findById(id: string): Promise<OrganizationMembership | null> {
    const orm = await this.tem
      .getManager()
      .findOne(OrganizationMembershipOrmEntity, { where: { id } });
    return orm ? OrganizationMembershipMapper.toDomain(orm) : null;
  }

  async findOne(
    userId: string,
    organizationId: string,
    role: MembershipRole,
  ): Promise<OrganizationMembership | null> {
    const orm = await this.tem
      .getManager()
      .findOne(OrganizationMembershipOrmEntity, {
        where: { userId, organizationId, role },
      });
    return orm ? OrganizationMembershipMapper.toDomain(orm) : null;
  }

  async findActiveByUserAndOrg(
    userId: string,
    organizationId: string,
  ): Promise<OrganizationMembership[]> {
    const rows = await this.tem.getManager().find(OrganizationMembershipOrmEntity, {
      where: { userId, organizationId, status: MembershipStatus.ACTIVE },
      order: { joinedAt: 'ASC', id: 'ASC' },
    });
    return rows.map((row) => OrganizationMembershipMapper.toDomain(row));
  }

  async findActiveOrganizationsOfUser(
    userId: string,
  ): Promise<Array<{ organization: Organization; roles: MembershipRole[] }>> {
    const rows = await this.tem
      .getManager()
      .createQueryBuilder(OrganizationMembershipOrmEntity, 'm')
      .innerJoinAndSelect('m.organization', 'o')
      .where('m.userId = :userId', { userId })
      .andWhere('m.status = :status', { status: MembershipStatus.ACTIVE })
      .andWhere('o.isActive = true')
      .orderBy('o.createdAt', 'ASC')
      .addOrderBy('m.role', 'ASC')
      .getMany();

    const grouped = new Map<
      string,
      { organization: Organization; roles: MembershipRole[] }
    >();

    for (const row of rows) {
      const orgOrm = row.organization as OrganizationOrmEntity;
      const existing = grouped.get(orgOrm.id);
      if (existing) {
        existing.roles.push(row.role);
      } else {
        grouped.set(orgOrm.id, {
          organization: OrganizationMapper.toDomain(orgOrm),
          roles: [row.role],
        });
      }
    }

    return Array.from(grouped.values());
  }

  async countActiveByRole(organizationId: string, role: MembershipRole): Promise<number> {
    return this.tem.getManager().count(OrganizationMembershipOrmEntity, {
      where: { organizationId, role, status: MembershipStatus.ACTIVE },
    });
  }

  async listByOrganization(
    organizationId: string,
    filter: ListMembersFilter,
    page: { limit: number; offset: number },
  ): Promise<{ items: MemberRow[]; total: number }> {
    const conditions: string[] = ['m.organization_id = $1'];
    const params: unknown[] = [organizationId];

    if (filter.status) {
      params.push(filter.status);
      conditions.push(`m.status = $${params.length}`);
    }
    if (filter.role) {
      params.push(filter.role);
      conditions.push(`m.role = $${params.length}`);
    }

    const whereClause = conditions.join(' AND ');
    const manager = this.tem.getManager();

    const countRows: Array<{ total: string }> = await manager.query(
      `SELECT COUNT(*)::text AS total
       FROM iam.organization_memberships m
       WHERE ${whereClause}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? '0');

    const pageParams = [...params, page.limit, page.offset];
    const limitIdx = params.length + 1;
    const offsetIdx = params.length + 2;

    const itemRows: Array<{
      membership_id: string;
      user_id: string;
      email: string;
      first_name: string;
      last_name: string;
      athlete_profile_id: string | null;
      role: MembershipRole;
      status: MembershipStatus;
      joined_at: Date;
    }> = await manager.query(
      `SELECT m.id AS membership_id,
              m.user_id,
              u.email,
              u.first_name,
              u.last_name,
              ap.id AS athlete_profile_id,
              m.role,
              m.status,
              m.joined_at
       FROM iam.organization_memberships m
       JOIN iam.users u ON u.id = m.user_id
       LEFT JOIN iam.athlete_profiles ap ON ap.user_id = u.id
       WHERE ${whereClause}
       ORDER BY m.joined_at ASC, m.id ASC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      pageParams,
    );

    return {
      total,
      items: itemRows.map((row) => ({
        membershipId: row.membership_id,
        userId: row.user_id,
        email: row.email,
        firstName: row.first_name,
        lastName: row.last_name,
        athleteProfileId: row.athlete_profile_id,
        role: row.role,
        status: row.status,
        joinedAt: new Date(row.joined_at),
      })),
    };
  }

  async isActiveAthleteOf(
    athleteProfileId: string,
    organizationId: string,
  ): Promise<boolean> {
    const rows: Array<{ exists: boolean }> = await this.tem.getManager().query(
      `SELECT EXISTS (
         SELECT 1
         FROM iam.organization_memberships m
         JOIN iam.users u ON u.id = m.user_id AND u.is_active = true
         JOIN iam.athlete_profiles ap ON ap.user_id = u.id
         WHERE ap.id = $1
           AND m.organization_id = $2
           AND m.role = 'ATHLETE'
           AND m.status = 'ACTIVE'
       ) AS exists`,
      [athleteProfileId, organizationId],
    );
    return Boolean(rows[0]?.exists);
  }

  async listActiveAthleteProfileIds(organizationId: string): Promise<string[]> {
    const rows: Array<{ id: string }> = await this.tem.getManager().query(
      `SELECT ap.id
       FROM iam.organization_memberships m
       JOIN iam.users u ON u.id = m.user_id AND u.is_active = true
       JOIN iam.athlete_profiles ap ON ap.user_id = u.id
       WHERE m.organization_id = $1
         AND m.role = 'ATHLETE'
         AND m.status = 'ACTIVE'
       ORDER BY ap.id ASC`,
      [organizationId],
    );
    return rows.map((r) => r.id);
  }

  async findSharedStaffOrganizations(
    staffUserId: string,
    athleteProfileId: string,
  ): Promise<Array<{ organizationId: string; organizationType: OrganizationType }>> {
    const rows: Array<{
      organization_id: string;
      organization_type: OrganizationType;
    }> = await this.tem.getManager().query(
      `SELECT DISTINCT o.id AS organization_id, o.type AS organization_type
       FROM iam.organization_memberships staff
       JOIN iam.organizations o ON o.id = staff.organization_id AND o.is_active = true
       JOIN iam.organization_memberships ath
         ON ath.organization_id = o.id
        AND ath.role = 'ATHLETE'
        AND ath.status = 'ACTIVE'
       JOIN iam.athlete_profiles ap ON ap.user_id = ath.user_id AND ap.id = $2
       WHERE staff.user_id = $1
         AND staff.role IN ('COACH', 'PRESIDENT')
         AND staff.status = 'ACTIVE'
       ORDER BY o.id ASC`,
      [staffUserId, athleteProfileId],
    );

    return rows.map((row) => ({
      organizationId: row.organization_id,
      organizationType: row.organization_type,
    }));
  }

  async save(membership: OrganizationMembership): Promise<void> {
    await this.tem
      .getManager()
      .save(
        OrganizationMembershipOrmEntity,
        OrganizationMembershipMapper.toOrm(membership),
      );
  }

  async saveMany(memberships: readonly OrganizationMembership[]): Promise<void> {
    if (memberships.length === 0) {
      return;
    }
    const entities = memberships.map((m) => OrganizationMembershipMapper.toOrm(m));
    await this.tem.getManager().save(OrganizationMembershipOrmEntity, entities);
  }
}
