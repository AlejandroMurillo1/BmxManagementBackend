import type { InvitationStatus } from '../../domain/enums/invitation-status.enum';
import type { MembershipRole } from '../../domain/enums/membership-role.enum';
import type { OrganizationType } from '../../domain/enums/organization-type.enum';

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

export interface MyInvitationView extends InvitationView {
  organizationName: string;
  organizationType: OrganizationType;
  organizationCity: string | null;
}

export interface CreatedInvitationView {
  invitation: InvitationView;
  token: string;
}
