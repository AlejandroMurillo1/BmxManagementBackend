import { Visibility } from '../../../../shared/domain/visibility.enum';

export type SessionOrgRole = 'ATHLETE' | 'COACH' | 'PRESIDENT';

export interface SessionAccessInfo {
  readonly organizationId: string | null;
  readonly visibility: Visibility;
  readonly createdBy: string;
}

export interface SessionReadViewer {
  readonly userId: string;
  readonly athleteProfileId: string | null;
  readonly rolesInSessionOrg: readonly SessionOrgRole[];
  readonly hasAttendance: boolean;
}

export interface SessionManageViewer {
  readonly userId: string;
  readonly rolesInSessionOrg: readonly SessionOrgRole[];
}

export class SessionAccessPolicyService {
  isOrgStaff(rolesInOrg: readonly SessionOrgRole[]): boolean {
    return rolesInOrg.includes('COACH') || rolesInOrg.includes('PRESIDENT');
  }

  canRead(input: { session: SessionAccessInfo; viewer: SessionReadViewer }): boolean {
    const { session, viewer } = input;

    if (session.organizationId === null) {
      return viewer.userId === session.createdBy;
    }

    if (viewer.rolesInSessionOrg.length === 0) {
      return false;
    }

    if (this.isOrgStaff(viewer.rolesInSessionOrg)) {
      return true;
    }

    if (session.visibility === Visibility.ORGANIZATION) {
      return true;
    }

    return viewer.hasAttendance;
  }

  canManage(input: {
    session: SessionAccessInfo;
    viewer: SessionManageViewer;
  }): boolean {
    const { session, viewer } = input;

    if (session.organizationId === null) {
      return viewer.userId === session.createdBy;
    }

    return this.isOrgStaff(viewer.rolesInSessionOrg);
  }
}
