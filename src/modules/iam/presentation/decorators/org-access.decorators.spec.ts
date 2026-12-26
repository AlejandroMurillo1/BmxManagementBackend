import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { OrganizationType } from '../../domain/enums/organization-type.enum';
import {
  AthleteAccess,
  AthleteScope,
  extractAthleteScope,
  extractOrgAccessContext,
  ORG_ACCESS_REQUIREMENT_KEY,
  OrgAccessContext,
  OrgRoles,
} from './org-access.decorators';

class DecoratedSampleController {
  @OrgRoles([MembershipRole.COACH, MembershipRole.PRESIDENT])
  defaultOrgRoles(): void {}

  @OrgRoles([MembershipRole.PRESIDENT], { source: 'body', key: 'orgId' })
  bodyOrgRoles(): void {}

  @AthleteAccess('READ')
  readAthlete(): void {}

  @AthleteAccess('WRITE', 'targetAthleteId')
  writeAthlete(): void {}
}

describe('OrgRoles, AthleteAccess and context parameter decorators', () => {
  const reflector = new Reflector();

  it('should attach ORG_ROLE metadata with default params.organizationId and custom source/key', () => {
    expect(
      reflector.get(
        ORG_ACCESS_REQUIREMENT_KEY,
        DecoratedSampleController.prototype.defaultOrgRoles,
      ),
    ).toEqual({
      kind: 'ORG_ROLE',
      roles: [MembershipRole.COACH, MembershipRole.PRESIDENT],
      source: 'params',
      key: 'organizationId',
    });

    expect(
      reflector.get(
        ORG_ACCESS_REQUIREMENT_KEY,
        DecoratedSampleController.prototype.bodyOrgRoles,
      ),
    ).toEqual({
      kind: 'ORG_ROLE',
      roles: [MembershipRole.PRESIDENT],
      source: 'body',
      key: 'orgId',
    });
  });

  it('should attach ATHLETE metadata with default params.athleteId and custom key', () => {
    expect(
      reflector.get(
        ORG_ACCESS_REQUIREMENT_KEY,
        DecoratedSampleController.prototype.readAthlete,
      ),
    ).toEqual({
      kind: 'ATHLETE',
      mode: 'READ',
      key: 'athleteId',
    });

    expect(
      reflector.get(
        ORG_ACCESS_REQUIREMENT_KEY,
        DecoratedSampleController.prototype.writeAthlete,
      ),
    ).toEqual({
      kind: 'ATHLETE',
      mode: 'WRITE',
      key: 'targetAthleteId',
    });
  });

  it('should extract request.orgAccess and request.athleteAccess via parameter factories', () => {
    const orgAccess = {
      organizationId: 'org-1',
      organizationType: OrganizationType.CLUB,
      roles: [MembershipRole.COACH],
    };
    const athleteAccess = {
      athleteProfileId: 'ath-1',
      scope: { kind: 'OWNER' as const },
    };

    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ orgAccess, athleteAccess }),
      }),
    } as unknown as ExecutionContext;

    expect(typeof OrgAccessContext()).toBe('function');
    expect(typeof AthleteScope()).toBe('function');
    expect(extractOrgAccessContext(undefined, ctx)).toBe(orgAccess);
    expect(extractAthleteScope(undefined, ctx)).toBe(athleteAccess);
  });
});
