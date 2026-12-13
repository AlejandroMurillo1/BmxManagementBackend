import {
  BusinessRuleViolationError,
  ConflictError,
  ForbiddenError,
  GoneError,
  NotFoundError,
  UnauthorizedError,
  ValidationDomainError,
} from '../../../../shared/domain/errors/domain-error';
import { IAM_EVENTS } from '../events/invitation-created.event';
import { IamErrors } from './iam.errors';

describe('IamErrors catalog', () => {
  it('[IAM-ERR-01] should build every IAM domain error with its exact class and code', () => {
    const table = [
      [IamErrors.emailAlreadyRegistered(), ConflictError, 'EMAIL_ALREADY_REGISTERED'],
      [IamErrors.invalidCredentials(), UnauthorizedError, 'INVALID_CREDENTIALS'],
      [IamErrors.refreshTokenMissing(), UnauthorizedError, 'REFRESH_TOKEN_MISSING'],
      [IamErrors.refreshTokenInvalid(), UnauthorizedError, 'REFRESH_TOKEN_INVALID'],
      [IamErrors.userNotFound(), NotFoundError, 'USER_NOT_FOUND'],
      [IamErrors.athleteProfileNotFound(), NotFoundError, 'ATHLETE_PROFILE_NOT_FOUND'],
      [IamErrors.organizationNotFound(), NotFoundError, 'ORGANIZATION_NOT_FOUND'],
      [IamErrors.invitationNotFound(), NotFoundError, 'INVITATION_NOT_FOUND'],
      [IamErrors.membershipNotFound(), NotFoundError, 'MEMBERSHIP_NOT_FOUND'],
      [
        IamErrors.athleteProfileAlreadyExists(),
        ConflictError,
        'ATHLETE_PROFILE_ALREADY_EXISTS',
      ],
      [IamErrors.invitationNotPending(), ConflictError, 'INVITATION_NOT_PENDING'],
      [IamErrors.invitationAlreadyPending(), ConflictError, 'INVITATION_ALREADY_PENDING'],
      [IamErrors.alreadyMember(), ConflictError, 'ALREADY_MEMBER'],
      [IamErrors.athleteAlreadyInClub(), ConflictError, 'ATHLETE_ALREADY_IN_CLUB'],
      [IamErrors.membershipNotActive(), ConflictError, 'MEMBERSHIP_NOT_ACTIVE'],
      [IamErrors.lastPresident(), ConflictError, 'LAST_PRESIDENT'],
      [IamErrors.insufficientOrgRole(), ForbiddenError, 'INSUFFICIENT_ORG_ROLE'],
      [IamErrors.athleteAccessDenied(), ForbiddenError, 'ATHLETE_ACCESS_DENIED'],
      [IamErrors.invitationEmailMismatch(), ForbiddenError, 'INVITATION_EMAIL_MISMATCH'],
      [IamErrors.invitationRoleNotAllowed(), ForbiddenError, 'INVITATION_ROLE_NOT_ALLOWED'],
      [IamErrors.membershipRevokeNotAllowed(), ForbiddenError, 'MEMBERSHIP_REVOKE_NOT_ALLOWED'],
      [IamErrors.invitationExpired(), GoneError, 'INVITATION_EXPIRED'],
      [
        IamErrors.organizationInactive(),
        BusinessRuleViolationError,
        'ORGANIZATION_INACTIVE',
      ],
      [IamErrors.invalidBirthDate('invalid'), ValidationDomainError, 'INVALID_BIRTH_DATE'],
      [IamErrors.invalidName('invalid'), ValidationDomainError, 'INVALID_NAME'],
      [IamErrors.invalidEmail('invalid'), ValidationDomainError, 'INVALID_EMAIL'],
    ] as const;

    for (const [error, expectedClass, expectedCode] of table) {
      expect(error).toBeInstanceOf(expectedClass);
      expect(error.code).toBe(expectedCode);
    }

    expect(IAM_EVENTS.INVITATION_CREATED).toBe('iam.invitation.created');
    expect(IAM_EVENTS.MEMBERSHIP_REVOKED).toBe('iam.membership.revoked');
  });
});
