import {
  BusinessRuleViolationError,
  ConflictError,
  ForbiddenError,
  GoneError,
  NotFoundError,
  UnauthorizedError,
  ValidationDomainError,
} from '../../../../shared/domain/errors/domain-error';

export const IamErrors = {
  emailAlreadyRegistered: () =>
    new ConflictError('EMAIL_ALREADY_REGISTERED', 'Email address is already registered'),
  invalidCredentials: () =>
    new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid email or password'),
  refreshTokenMissing: () =>
    new UnauthorizedError('REFRESH_TOKEN_MISSING', 'Refresh token cookie is missing'),
  refreshTokenInvalid: () =>
    new UnauthorizedError('REFRESH_TOKEN_INVALID', 'Refresh token is invalid or expired'),
  userNotFound: () => new NotFoundError('USER_NOT_FOUND', 'User was not found'),
  athleteProfileNotFound: () =>
    new NotFoundError('ATHLETE_PROFILE_NOT_FOUND', 'Athlete profile was not found'),
  organizationNotFound: () =>
    new NotFoundError('ORGANIZATION_NOT_FOUND', 'Organization was not found'),
  invitationNotFound: () =>
    new NotFoundError('INVITATION_NOT_FOUND', 'Invitation was not found'),
  membershipNotFound: () =>
    new NotFoundError('MEMBERSHIP_NOT_FOUND', 'Organization membership was not found'),
  athleteProfileAlreadyExists: () =>
    new ConflictError(
      'ATHLETE_PROFILE_ALREADY_EXISTS',
      'User already has an athlete profile',
    ),
  invitationNotPending: () =>
    new ConflictError('INVITATION_NOT_PENDING', 'Invitation is no longer pending'),
  invitationAlreadyPending: () =>
    new ConflictError(
      'INVITATION_ALREADY_PENDING',
      'A pending invitation already exists for this email and role',
    ),
  alreadyMember: () =>
    new ConflictError(
      'ALREADY_MEMBER',
      'User is already an active member of this organization with the requested role',
    ),
  athleteAlreadyInClub: () =>
    new ConflictError(
      'ATHLETE_ALREADY_IN_CLUB',
      'Athlete already has an active membership in another club',
    ),
  membershipNotActive: () =>
    new ConflictError('MEMBERSHIP_NOT_ACTIVE', 'Organization membership is not active'),
  lastPresident: () =>
    new ConflictError(
      'LAST_PRESIDENT',
      'Cannot remove or leave as the last active president of the organization',
    ),
  insufficientOrgRole: () =>
    new ForbiddenError(
      'INSUFFICIENT_ORG_ROLE',
      'Insufficient role within the target organization',
    ),
  athleteAccessDenied: () =>
    new ForbiddenError('ATHLETE_ACCESS_DENIED', 'Access to this athlete profile is denied'),
  invitationEmailMismatch: () =>
    new ForbiddenError(
      'INVITATION_EMAIL_MISMATCH',
      'Authenticated user email does not match invitation recipient',
    ),
  invitationRoleNotAllowed: () =>
    new ForbiddenError(
      'INVITATION_ROLE_NOT_ALLOWED',
      'Actor role is not permitted to manage invitations for this target role',
    ),
  membershipRevokeNotAllowed: () =>
    new ForbiddenError(
      'MEMBERSHIP_REVOKE_NOT_ALLOWED',
      'Actor role is not permitted to revoke this membership role',
    ),
  invitationExpired: () =>
    new GoneError('INVITATION_EXPIRED', 'Invitation has expired'),
  organizationInactive: () =>
    new BusinessRuleViolationError('ORGANIZATION_INACTIVE', 'Organization is inactive'),
  invalidBirthDate: (message: string) =>
    new ValidationDomainError('INVALID_BIRTH_DATE', message),
  invalidName: (message: string) => new ValidationDomainError('INVALID_NAME', message),
  invalidEmail: (message: string) => new ValidationDomainError('INVALID_EMAIL', message),
} as const;
