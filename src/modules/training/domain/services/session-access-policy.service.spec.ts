import { Visibility } from '../../../../shared/domain/visibility.enum';
import { SessionAccessPolicyService } from './session-access-policy.service';

describe('SessionAccessPolicyService', () => {
  const policy = new SessionAccessPolicyService();
  const creatorId = 'user-creator';
  const coachId = 'user-coach';
  const athleteUserId = 'user-athlete';
  const athleteProfileId = 'ath-profile-1';
  const orgId = 'org-1';

  it('[TR-ACC-01] should allow ONLY creator to read and manage an autonomous session', () => {
    const session = {
      organizationId: null,
      visibility: Visibility.PRIVATE,
      createdBy: creatorId,
    };

    expect(
      policy.canRead({
        session,
        viewer: {
          userId: creatorId,
          athleteProfileId,
          rolesInSessionOrg: [],
          hasAttendance: true,
        },
      }),
    ).toBe(true);
    expect(
      policy.canManage({
        session,
        viewer: { userId: creatorId, rolesInSessionOrg: [] },
      }),
    ).toBe(true);
  });

  it('[TR-ACC-02] should deny athlete coach from reading or managing athlete autonomous PRIVATE session', () => {
    const session = {
      organizationId: null,
      visibility: Visibility.PRIVATE,
      createdBy: creatorId,
    };

    expect(
      policy.canRead({
        session,
        viewer: {
          userId: coachId,
          athleteProfileId: null,
          rolesInSessionOrg: ['COACH', 'PRESIDENT'],
          hasAttendance: false,
        },
      }),
    ).toBe(false);
    expect(
      policy.canManage({
        session,
        viewer: { userId: coachId, rolesInSessionOrg: ['COACH', 'PRESIDENT'] },
      }),
    ).toBe(false);
  });

  it('[TR-ACC-03] should allow active ATHLETE to read ORGANIZATION session without manage rights', () => {
    const session = {
      organizationId: orgId,
      visibility: Visibility.ORGANIZATION,
      createdBy: coachId,
    };

    expect(
      policy.canRead({
        session,
        viewer: {
          userId: athleteUserId,
          athleteProfileId,
          rolesInSessionOrg: ['ATHLETE'],
          hasAttendance: false,
        },
      }),
    ).toBe(true);
    expect(
      policy.canManage({
        session,
        viewer: { userId: athleteUserId, rolesInSessionOrg: ['ATHLETE'] },
      }),
    ).toBe(false);
  });

  it('[TR-ACC-04] should allow active COACH or PRESIDENT to read and manage any organization session (ORGANIZATION or PRIVATE)', () => {
    for (const visibility of [Visibility.ORGANIZATION, Visibility.PRIVATE]) {
      const session = {
        organizationId: orgId,
        visibility,
        createdBy: 'another-coach',
      };

      for (const staffRole of ['COACH', 'PRESIDENT'] as const) {
        expect(
          policy.canRead({
            session,
            viewer: {
              userId: coachId,
              athleteProfileId: null,
              rolesInSessionOrg: [staffRole],
              hasAttendance: false,
            },
          }),
        ).toBe(true);
        expect(
          policy.canManage({
            session,
            viewer: { userId: coachId, rolesInSessionOrg: [staffRole] },
          }),
        ).toBe(true);
        expect(policy.isOrgStaff([staffRole])).toBe(true);
      }
    }
    expect(policy.isOrgStaff(['ATHLETE'])).toBe(false);
    expect(policy.isOrgStaff([])).toBe(false);
  });

  it('[TR-ACC-05] [TR-ACC-06] should allow active ATHLETE on org PRIVATE session ONLY when hasAttendance is true', () => {
    const session = {
      organizationId: orgId,
      visibility: Visibility.PRIVATE,
      createdBy: coachId,
    };

    expect(
      policy.canRead({
        session,
        viewer: {
          userId: athleteUserId,
          athleteProfileId,
          rolesInSessionOrg: ['ATHLETE'],
          hasAttendance: true,
        },
      }),
    ).toBe(true);

    expect(
      policy.canRead({
        session,
        viewer: {
          userId: athleteUserId,
          athleteProfileId,
          rolesInSessionOrg: ['ATHLETE'],
          hasAttendance: false,
        },
      }),
    ).toBe(false);
  });

  it('[TR-ACC-07] should deny read and manage on organization session when viewer has no active roles (non-member or revoked)', () => {
    const session = {
      organizationId: orgId,
      visibility: Visibility.ORGANIZATION,
      createdBy: coachId,
    };

    expect(
      policy.canRead({
        session,
        viewer: {
          userId: athleteUserId,
          athleteProfileId,
          rolesInSessionOrg: [],
          hasAttendance: true,
        },
      }),
    ).toBe(false);
    expect(
      policy.canManage({
        session,
        viewer: { userId: athleteUserId, rolesInSessionOrg: [] },
      }),
    ).toBe(false);
  });
});
