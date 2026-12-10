import { Invitation } from '../../../domain/entities/invitation.entity';
import { InvitationOrmEntity } from '../entities/invitation.orm-entity';

export class InvitationMapper {
  static toDomain(orm: InvitationOrmEntity): Invitation {
    return Invitation.restore({
      id: orm.id,
      organizationId: orm.organizationId,
      invitedEmail: orm.invitedEmail,
      targetRole: orm.targetRole,
      token: orm.token,
      status: orm.status,
      expiresAt: orm.expiresAt,
      invitedBy: orm.invitedBy,
      createdAt: orm.createdAt,
    });
  }

  static toOrm(domain: Invitation): InvitationOrmEntity {
    const snap = domain.toSnapshot();
    const orm = new InvitationOrmEntity();
    orm.id = snap.id;
    orm.organizationId = snap.organizationId;
    orm.invitedEmail = snap.invitedEmail;
    orm.targetRole = snap.targetRole;
    orm.token = snap.token;
    orm.status = snap.status;
    orm.expiresAt = snap.expiresAt;
    orm.invitedBy = snap.invitedBy;
    orm.createdAt = snap.createdAt;
    return orm;
  }
}
