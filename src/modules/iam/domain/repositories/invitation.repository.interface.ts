import type { Invitation } from '../entities/invitation.entity';
import type { InvitationStatus } from '../enums/invitation-status.enum';
import type { MembershipRole } from '../enums/membership-role.enum';

export const INVITATION_REPOSITORY = Symbol('INVITATION_REPOSITORY');

export interface InvitationRepository {
  findById(id: string): Promise<Invitation | null>;
  findByTokenHash(tokenHash: string): Promise<Invitation | null>;
  findPending(
    organizationId: string,
    invitedEmail: string,
    targetRole: MembershipRole,
  ): Promise<Invitation | null>;
  listByOrganization(
    organizationId: string,
    status?: InvitationStatus,
  ): Promise<Invitation[]>;
  save(invitation: Invitation): Promise<void>;
}
