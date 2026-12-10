import type { MembershipRole } from '../enums/membership-role.enum';

export interface MembershipRevokedEvent {
  membershipId: string;
  userId: string;
  organizationId: string;
  role: MembershipRole;
  revokedBy: string;
  occurredAt: string;
}
