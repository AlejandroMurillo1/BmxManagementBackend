import { Visibility } from '../../../../shared/domain/visibility.enum';
import { OrganizationType } from '../enums/organization-type.enum';
import { AthleteReadScopeService } from './athlete-read-scope.service';

describe('AthleteReadScopeService (SELECTION > CLUB hierarchy)', () => {
  const service = new AthleteReadScopeService();

  it('[IAM-SCP-01] should resolve OWNER scope when viewer is the athlete owner', () => {
    expect(
      service.resolve({
        isOwner: true,
        sharedStaffOrganizations: [],
      }),
    ).toEqual({ kind: 'OWNER' });
  });

  it('[IAM-SCP-02] should resolve STAFF scope with allOrigins=true when staff of a shared SELECTION', () => {
    expect(
      service.resolve({
        isOwner: false,
        sharedStaffOrganizations: [
          { organizationId: 'org-sel-1', organizationType: OrganizationType.SELECTION },
        ],
      }),
    ).toEqual({
      kind: 'STAFF',
      allOrigins: true,
      originOrganizationIds: ['org-sel-1'],
    });
  });

  it('[IAM-SCP-03] should resolve STAFF scope with allOrigins=false when staff only of a CLUB', () => {
    expect(
      service.resolve({
        isOwner: false,
        sharedStaffOrganizations: [
          { organizationId: 'org-club-1', organizationType: OrganizationType.CLUB },
        ],
      }),
    ).toEqual({
      kind: 'STAFF',
      allOrigins: false,
      originOrganizationIds: ['org-club-1'],
    });
  });

  it('[IAM-SCP-04] should deduplicate and sort originOrganizationIds and enable allOrigins when mixed CLUB + SELECTION', () => {
    expect(
      service.resolve({
        isOwner: false,
        sharedStaffOrganizations: [
          { organizationId: 'org-s', organizationType: OrganizationType.SELECTION },
          { organizationId: 'org-c2', organizationType: OrganizationType.CLUB },
          { organizationId: 'org-c1', organizationType: OrganizationType.CLUB },
          { organizationId: 'org-c1', organizationType: OrganizationType.CLUB },
        ],
      }),
    ).toEqual({
      kind: 'STAFF',
      allOrigins: true,
      originOrganizationIds: ['org-c1', 'org-c2', 'org-s'],
    });
  });

  it('[IAM-SCP-05] should resolve NONE when neither owner nor shared staff', () => {
    expect(
      service.resolve({
        isOwner: false,
        sharedStaffOrganizations: [],
      }),
    ).toEqual({ kind: 'NONE' });
  });

  it('[IAM-SCP-06] should allow OWNER to read PRIVATE and ORGANIZATION records', () => {
    expect(
      service.canRead(
        { kind: 'OWNER' },
        { visibility: Visibility.PRIVATE, originOrganizationId: null },
      ),
    ).toBe(true);
  });

  it('[IAM-SCP-07] should NEVER allow STAFF (even SELECTION) to read PRIVATE records', () => {
    expect(
      service.canRead(
        { kind: 'STAFF', allOrigins: true, originOrganizationIds: ['org-sel'] },
        { visibility: Visibility.PRIVATE, originOrganizationId: 'org-club' },
      ),
    ).toBe(false);
  });

  it('[IAM-SCP-08] should allow CLUB staff to read ORGANIZATION record originating from their own club', () => {
    expect(
      service.canRead(
        { kind: 'STAFF', allOrigins: false, originOrganizationIds: ['club-c'] },
        { visibility: Visibility.ORGANIZATION, originOrganizationId: 'club-c' },
      ),
    ).toBe(true);
  });

  it('[IAM-SCP-09] should DENY CLUB staff from reading ORGANIZATION record originating from a SELECTION', () => {
    expect(
      service.canRead(
        { kind: 'STAFF', allOrigins: false, originOrganizationIds: ['club-c'] },
        { visibility: Visibility.ORGANIZATION, originOrganizationId: 'sel-s' },
      ),
    ).toBe(false);
  });

  it('[IAM-SCP-10] should DENY CLUB C1 staff from reading ORGANIZATION record originating from another CLUB C2', () => {
    expect(
      service.canRead(
        { kind: 'STAFF', allOrigins: false, originOrganizationIds: ['club-c1'] },
        { visibility: Visibility.ORGANIZATION, originOrganizationId: 'club-c2' },
      ),
    ).toBe(false);
  });

  it('[IAM-SCP-11] should allow SELECTION staff to read ORGANIZATION record originating from ANY club', () => {
    expect(
      service.canRead(
        { kind: 'STAFF', allOrigins: true, originOrganizationIds: ['sel-s'] },
        { visibility: Visibility.ORGANIZATION, originOrganizationId: 'club-c' },
      ),
    ).toBe(true);
  });

  it('[IAM-SCP-12] should allow CLUB staff to read ORGANIZATION record with null origin (e.g. physical records)', () => {
    expect(
      service.canRead(
        { kind: 'STAFF', allOrigins: false, originOrganizationIds: ['club-c'] },
        { visibility: Visibility.ORGANIZATION, originOrganizationId: null },
      ),
    ).toBe(true);
  });

  it('[IAM-SCP-13] should DENY NONE scope from reading any record', () => {
    expect(
      service.canRead(
        { kind: 'NONE' },
        { visibility: Visibility.ORGANIZATION, originOrganizationId: null },
      ),
    ).toBe(false);
  });
});
