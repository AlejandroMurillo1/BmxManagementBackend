import { BadRequestException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { IamFacade } from '../../application/iam.facade';
import { Gender } from '../../domain/enums/gender.enum';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { OrganizationType } from '../../domain/enums/organization-type.enum';
import { AthleteAccess, OrgRoles } from '../decorators/org-access.decorators';
import type { AuthenticatedUser } from '../types/authenticated-user';
import { OrgRoleGuard } from './org-role.guard';

const ORG_UUID = '00000000-0000-4000-8000-000000000021';
const ATH_UUID = '00000000-0000-4000-8000-000000000011';

class GuardTargetController {
  open(): void {}

  @OrgRoles([MembershipRole.COACH, MembershipRole.PRESIDENT])
  orgStaffOnly(): void {}

  @OrgRoles([MembershipRole.COACH], { source: 'body', key: 'organizationId' })
  orgFromBody(): void {}

  @AthleteAccess('READ')
  athleteRead(): void {}

  @AthleteAccess('WRITE')
  athleteWrite(): void {}
}

function makeHttpContext(
  handlerName: keyof GuardTargetController,
  reqOverrides: {
    user?: AuthenticatedUser;
    params?: Record<string, unknown>;
    body?: Record<string, unknown>;
    query?: Record<string, unknown>;
  },
) {
  const request: Record<string, unknown> = {
    user:
      'user' in reqOverrides
        ? reqOverrides.user
        : { userId: 'u1', email: 'a@b.co', athleteProfileId: null },
    params: reqOverrides.params ?? {},
    body: reqOverrides.body ?? {},
    query: reqOverrides.query ?? {},
  };

  const ctx = {
    getHandler: () => GuardTargetController.prototype[handlerName],
    getClass: () => GuardTargetController,
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;

  return { ctx, request };
}

function setup() {
  const iamFacade: jest.Mocked<
    Pick<
      IamFacade,
      | 'getOrganization'
      | 'getOrganizationAccess'
      | 'getAthleteProfile'
      | 'getAthleteReadScope'
      | 'canManageAthlete'
    >
  > = {
    getOrganization: jest.fn(),
    getOrganizationAccess: jest.fn(),
    getAthleteProfile: jest.fn(),
    getAthleteReadScope: jest.fn(),
    canManageAthlete: jest.fn(),
  };

  const guard = new OrgRoleGuard(new Reflector(), iamFacade as unknown as IamFacade);
  return { guard, iamFacade };
}

describe('OrgRoleGuard', () => {
  it('[IAM-ORG-G-01] should allow execution when no access requirement metadata is present', async () => {
    const { guard } = setup();
    const { ctx } = makeHttpContext('open', {});

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('[IAM-ORG-G-02] should grant access and attach request.orgAccess when user holds required active role', async () => {
    const { guard, iamFacade } = setup();
    iamFacade.getOrganization.mockResolvedValue({
      id: ORG_UUID,
      name: 'Club',
      type: OrganizationType.CLUB,
      city: null,
      isActive: true,
    });
    iamFacade.getOrganizationAccess.mockResolvedValue({
      organizationId: ORG_UUID,
      organizationType: OrganizationType.CLUB,
      roles: [MembershipRole.COACH],
    });

    const { ctx, request } = makeHttpContext('orgStaffOnly', {
      params: { organizationId: ORG_UUID },
    });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(request.orgAccess).toEqual({
      organizationId: ORG_UUID,
      organizationType: OrganizationType.CLUB,
      roles: [MembershipRole.COACH],
    });
  });

  it('[IAM-ORG-G-03] should read organizationId from body when configured with source="body"', async () => {
    const { guard, iamFacade } = setup();
    iamFacade.getOrganization.mockResolvedValue({
      id: ORG_UUID,
      name: 'Club',
      type: OrganizationType.CLUB,
      city: null,
      isActive: true,
    });
    iamFacade.getOrganizationAccess.mockResolvedValue({
      organizationId: ORG_UUID,
      organizationType: OrganizationType.CLUB,
      roles: [MembershipRole.COACH],
    });

    const { ctx } = makeHttpContext('orgFromBody', {
      body: { organizationId: ORG_UUID },
    });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('[IAM-ORG-G-04] should throw BadRequestException ORGANIZATION_ID_REQUIRED or INVALID_ORGANIZATION_ID on missing/invalid UUID', async () => {
    const { guard } = setup();

    const missing = makeHttpContext('orgStaffOnly', { params: {} });
    await expect(guard.canActivate(missing.ctx)).rejects.toThrow(BadRequestException);
    try {
      await guard.canActivate(missing.ctx);
    } catch (err) {
      expect((err as BadRequestException).getResponse()).toMatchObject({
        code: 'ORGANIZATION_ID_REQUIRED',
      });
    }

    const malformed = makeHttpContext('orgStaffOnly', {
      params: { organizationId: 'not-a-uuid' },
    });
    try {
      await guard.canActivate(malformed.ctx);
    } catch (err) {
      expect((err as BadRequestException).getResponse()).toMatchObject({
        code: 'INVALID_ORGANIZATION_ID',
      });
    }
  });

  it('[IAM-ORG-G-05] should throw ORGANIZATION_NOT_FOUND (404) when organization does not exist', async () => {
    const { guard, iamFacade } = setup();
    iamFacade.getOrganization.mockResolvedValue(null);

    const { ctx } = makeHttpContext('orgStaffOnly', {
      params: { organizationId: ORG_UUID },
    });

    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      code: 'ORGANIZATION_NOT_FOUND',
    });
  });

  it('[IAM-ORG-G-06] should throw ORGANIZATION_INACTIVE (422) when organization is inactive', async () => {
    const { guard, iamFacade } = setup();
    iamFacade.getOrganization.mockResolvedValue({
      id: ORG_UUID,
      name: 'Inactive',
      type: OrganizationType.CLUB,
      city: null,
      isActive: false,
    });

    const { ctx } = makeHttpContext('orgStaffOnly', {
      params: { organizationId: ORG_UUID },
    });

    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      code: 'ORGANIZATION_INACTIVE',
    });
  });

  it('[IAM-ORG-G-07] [IAM-ORG-G-08] should throw INSUFFICIENT_ORG_ROLE (403) when user holds only ATHLETE or has REVOKED membership (empty roles)', async () => {
    const { guard, iamFacade } = setup();
    iamFacade.getOrganization.mockResolvedValue({
      id: ORG_UUID,
      name: 'Club',
      type: OrganizationType.CLUB,
      city: null,
      isActive: true,
    });

    iamFacade.getOrganizationAccess.mockResolvedValueOnce({
      organizationId: ORG_UUID,
      organizationType: OrganizationType.CLUB,
      roles: [MembershipRole.ATHLETE],
    });
    const { ctx } = makeHttpContext('orgStaffOnly', {
      params: { organizationId: ORG_UUID },
    });
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      code: 'INSUFFICIENT_ORG_ROLE',
    });

    iamFacade.getOrganizationAccess.mockResolvedValueOnce({
      organizationId: ORG_UUID,
      organizationType: OrganizationType.CLUB,
      roles: [],
    });
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      code: 'INSUFFICIENT_ORG_ROLE',
    });
  });

  it('[IAM-ORG-G-09] [IAM-ORG-G-10] should allow ATHLETE READ for OWNER and SELECTION staff and attach request.athleteAccess', async () => {
    const { guard, iamFacade } = setup();
    iamFacade.getAthleteProfile.mockResolvedValue({
      id: ATH_UUID,
      userId: 'u1',
      firstName: 'A',
      lastName: 'B',
      birthDate: null,
      gender: Gender.FEMALE,
      category: null,
    });

    iamFacade.getAthleteReadScope.mockResolvedValueOnce({ kind: 'OWNER' });
    const ownerCall = makeHttpContext('athleteRead', { params: { athleteId: ATH_UUID } });
    await expect(guard.canActivate(ownerCall.ctx)).resolves.toBe(true);
    expect(ownerCall.request.athleteAccess).toEqual({
      athleteProfileId: ATH_UUID,
      scope: { kind: 'OWNER' },
    });

    iamFacade.getAthleteReadScope.mockResolvedValueOnce({
      kind: 'STAFF',
      allOrigins: true,
      originOrganizationIds: [ORG_UUID],
    });
    const selCall = makeHttpContext('athleteRead', { params: { athleteId: ATH_UUID } });
    await expect(guard.canActivate(selCall.ctx)).resolves.toBe(true);
    expect(selCall.request.athleteAccess).toEqual({
      athleteProfileId: ATH_UUID,
      scope: { kind: 'STAFF', allOrigins: true, originOrganizationIds: [ORG_UUID] },
    });
  });

  it('[IAM-ORG-G-11] should deny ATHLETE READ with ATHLETE_ACCESS_DENIED when scope is NONE', async () => {
    const { guard, iamFacade } = setup();
    iamFacade.getAthleteProfile.mockResolvedValue({
      id: ATH_UUID,
      userId: 'other',
      firstName: 'A',
      lastName: 'B',
      birthDate: null,
      gender: null,
      category: null,
    });
    iamFacade.getAthleteReadScope.mockResolvedValue({ kind: 'NONE' });

    const { ctx } = makeHttpContext('athleteRead', { params: { athleteId: ATH_UUID } });
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      code: 'ATHLETE_ACCESS_DENIED',
    });
  });

  it('[IAM-ORG-G-12] should throw ATHLETE_PROFILE_NOT_FOUND (404) or BadRequestException on missing/invalid athleteId', async () => {
    const { guard, iamFacade } = setup();
    iamFacade.getAthleteProfile.mockResolvedValue(null);

    const { ctx } = makeHttpContext('athleteRead', { params: { athleteId: ATH_UUID } });
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      code: 'ATHLETE_PROFILE_NOT_FOUND',
    });

    const invalidUuid = makeHttpContext('athleteRead', {
      params: { athleteId: 'invalid-uuid' },
    });
    await expect(guard.canActivate(invalidUuid.ctx)).rejects.toThrow(BadRequestException);
  });

  it('[IAM-ORG-G-13] should evaluate ATHLETE WRITE via iamFacade.canManageAthlete', async () => {
    const { guard, iamFacade } = setup();
    iamFacade.getAthleteProfile.mockResolvedValue({
      id: ATH_UUID,
      userId: 'other',
      firstName: 'A',
      lastName: 'B',
      birthDate: null,
      gender: null,
      category: null,
    });

    iamFacade.canManageAthlete.mockResolvedValueOnce(true);
    const { ctx } = makeHttpContext('athleteWrite', { params: { athleteId: ATH_UUID } });
    await expect(guard.canActivate(ctx)).resolves.toBe(true);

    iamFacade.canManageAthlete.mockResolvedValueOnce(false);
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      code: 'ATHLETE_ACCESS_DENIED',
    });
  });

  it('[IAM-ORG-G-14] should throw UnauthorizedError when request.user is absent on protected route', async () => {
    const { guard } = setup();
    const { ctx } = makeHttpContext('orgStaffOnly', {
      user: undefined,
      params: { organizationId: ORG_UUID },
    });

    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });
});
