import type { MembershipRole } from '../enums/membership-role.enum';

export const IAM_EVENTS = {
  INVITATION_CREATED: 'iam.invitation.created',
  MEMBERSHIP_REVOKED: 'iam.membership.revoked',
} as const;

export interface InvitationCreatedEvent {
  invitationId: string;
  organizationId: string;
  invitedEmail: string;
  targetRole: MembershipRole;
  invitedBy: string;
  expiresAt: string;
}
