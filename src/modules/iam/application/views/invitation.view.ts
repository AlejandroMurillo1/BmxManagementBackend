import type { InvitationStatus } from '../../domain/enums/invitation-status.enum';
import type { MembershipRole } from '../../domain/enums/membership-role.enum';

export interface InvitationView {
  id: string;
  organizationId: string;
  invitedEmail: string;
  targetRole: MembershipRole;
  status: InvitationStatus;
  expiresAt: Date;
  invitedBy: string;
  createdAt: Date;
}

export interface CreatedInvitationView {
  invitation: InvitationView;
  token: string;
}
