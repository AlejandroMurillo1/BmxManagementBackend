export { IamFacade } from './application/iam.facade';
export type {
  AthleteProfileSummary,
  AthleteReadScope,
  AuthContext,
  OrganizationAccess,
  OrganizationSummary,
  RecordAccessTarget,
  UserSummary,
} from './application/iam.facade.types';
export { Gender } from './domain/enums/gender.enum';
export { MembershipRole } from './domain/enums/membership-role.enum';
export { OrganizationType } from './domain/enums/organization-type.enum';
export {
  IAM_EVENTS,
  type InvitationCreatedEvent,
} from './domain/events/invitation-created.event';
export type { MembershipRevokedEvent } from './domain/events/membership-revoked.event';
export { IamModule } from './iam.module';
export { CurrentUser } from './presentation/decorators/current-user.decorator';
export {
  AthleteAccess,
  AthleteScope,
  OrgAccessContext,
  OrgRoles,
} from './presentation/decorators/org-access.decorators';
export { OrgRoleGuard } from './presentation/guards/org-role.guard';
export type {
  AthleteAccessContextValue,
  AuthenticatedUser,
} from './presentation/types/authenticated-user';
