import type { MembershipRole } from '../../domain/enums/membership-role.enum';

export const ORG_ACCESS_REQUIREMENT_KEY = 'iam:org-access-requirement';

export type OrgAccessRequirement =
  | {
      kind: 'ORG_ROLE';
      roles: MembershipRole[];
      source: 'params' | 'body' | 'query';
      key: string;
    }
  | {
      kind: 'ATHLETE';
      mode: 'READ' | 'WRITE';
      key: string;
    };
