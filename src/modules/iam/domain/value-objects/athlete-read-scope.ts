import type { Visibility } from '../../../../shared/domain/visibility.enum';

export type AthleteReadScope =
  | { kind: 'OWNER' }
  | { kind: 'STAFF'; allOrigins: boolean; originOrganizationIds: string[] }
  | { kind: 'NONE' };

export interface RecordAccessTarget {
  visibility: Visibility;
  originOrganizationId: string | null;
}
