import type { OrganizationMembership } from '../entities/organization-membership.entity';
import type { Organization } from '../entities/organization.entity';
import type { MembershipRole } from '../enums/membership-role.enum';
import type { MembershipStatus } from '../enums/membership-status.enum';
import type { OrganizationType } from '../enums/organization-type.enum';

export const MEMBERSHIP_REPOSITORY = Symbol('MEMBERSHIP_REPOSITORY');

export interface MemberRow {
  membershipId: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  athleteProfileId: string | null;
  role: MembershipRole;
  status: MembershipStatus;
  joinedAt: Date;
}

export interface ListMembersFilter {
  status?: MembershipStatus;
  role?: MembershipRole;
}

export interface MembershipRepository {
  findById(id: string): Promise<OrganizationMembership | null>;
  findOne(
    userId: string,
    organizationId: string,
    role: MembershipRole,
  ): Promise<OrganizationMembership | null>;
  findActiveByUserAndOrg(
    userId: string,
    organizationId: string,
  ): Promise<OrganizationMembership[]>;
  findActiveOrganizationsOfUser(
    userId: string,
  ): Promise<Array<{ organization: Organization; roles: MembershipRole[] }>>;
  countActiveByRole(organizationId: string, role: MembershipRole): Promise<number>;
  listByOrganization(
    organizationId: string,
    filter: ListMembersFilter,
    page: { limit: number; offset: number },
  ): Promise<{ items: MemberRow[]; total: number }>;
  isActiveAthleteOf(athleteProfileId: string, organizationId: string): Promise<boolean>;
  listActiveAthleteProfileIds(organizationId: string): Promise<string[]>;
  findSharedStaffOrganizations(
    staffUserId: string,
    athleteProfileId: string,
  ): Promise<Array<{ organizationId: string; organizationType: OrganizationType }>>;
  save(membership: OrganizationMembership): Promise<void>;
  saveMany(memberships: readonly OrganizationMembership[]): Promise<void>;
}
