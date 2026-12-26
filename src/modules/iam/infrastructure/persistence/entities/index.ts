import { AthleteProfileOrmEntity } from './athlete-profile.orm-entity';
import { InvitationOrmEntity } from './invitation.orm-entity';
import { OrganizationMembershipOrmEntity } from './organization-membership.orm-entity';
import { OrganizationOrmEntity } from './organization.orm-entity';
import { UserOrmEntity } from './user.orm-entity';

export {
  AthleteProfileOrmEntity,
  InvitationOrmEntity,
  OrganizationMembershipOrmEntity,
  OrganizationOrmEntity,
  UserOrmEntity,
};

export const IAM_ORM_ENTITIES = [
  UserOrmEntity,
  AthleteProfileOrmEntity,
  OrganizationOrmEntity,
  OrganizationMembershipOrmEntity,
  InvitationOrmEntity,
];
