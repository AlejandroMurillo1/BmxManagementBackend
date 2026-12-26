import type { MembershipRole } from '../../domain/enums/membership-role.enum';
import type { MembershipStatus } from '../../domain/enums/membership-status.enum';

export interface MembershipView {
  id: string;
  userId: string;
  organizationId: string;
  role: MembershipRole;
  status: MembershipStatus;
  joinedAt: Date;
  updatedBy: string | null;
}

export interface MemberView {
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
