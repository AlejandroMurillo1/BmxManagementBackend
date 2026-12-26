import { anInvitation } from '../../../testing/iam.fixtures';
import { InvitationOrmEntity } from '../entities/invitation.orm-entity';
import { InvitationMapper } from './invitation.mapper';

describe('InvitationMapper', () => {
  it('[IAM-MAP-01] should round-trip Invitation <-> InvitationOrmEntity', () => {
    const domain = anInvitation();
    const orm = InvitationMapper.toOrm(domain);

    expect(orm).toBeInstanceOf(InvitationOrmEntity);
    expect(InvitationMapper.toDomain(orm).toSnapshot()).toEqual(domain.toSnapshot());
  });
});
