import { Visibility } from '../../../../shared/domain/visibility.enum';
import { OrganizationType } from '../enums/organization-type.enum';
import type {
  AthleteReadScope,
  RecordAccessTarget,
} from '../value-objects/athlete-read-scope';

export interface SharedStaffOrganization {
  organizationId: string;
  organizationType: OrganizationType;
}

export class AthleteReadScopeService {
  resolve(input: {
    isOwner: boolean;
    sharedStaffOrganizations: readonly SharedStaffOrganization[];
  }): AthleteReadScope {
    if (input.isOwner) {
      return { kind: 'OWNER' };
    }

    if (input.sharedStaffOrganizations.length === 0) {
      return { kind: 'NONE' };
    }

    const allOrigins = input.sharedStaffOrganizations.some(
      (org) => org.organizationType === OrganizationType.SELECTION,
    );
    const originOrganizationIds = Array.from(
      new Set(input.sharedStaffOrganizations.map((org) => org.organizationId)),
    ).sort();

    return {
      kind: 'STAFF',
      allOrigins,
      originOrganizationIds,
    };
  }

  canRead(scope: AthleteReadScope, target: RecordAccessTarget): boolean {
    if (scope.kind === 'OWNER') {
      return true;
    }
    if (scope.kind === 'NONE') {
      return false;
    }
    if (target.visibility === Visibility.PRIVATE) {
      return false;
    }
    if (scope.allOrigins || target.originOrganizationId === null) {
      return true;
    }
    return scope.originOrganizationIds.includes(target.originOrganizationId);
  }
}
