import {
  applyDecorators,
  createParamDecorator,
  type ExecutionContext,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { ApiForbiddenResponse } from '@nestjs/swagger';
import type { Request } from 'express';
import type { OrganizationAccess } from '../../application/iam.facade.types';
import type { MembershipRole } from '../../domain/enums/membership-role.enum';
import { OrgRoleGuard } from '../guards/org-role.guard';
import type { AthleteAccessContextValue } from '../types/authenticated-user';
import {
  ORG_ACCESS_REQUIREMENT_KEY,
  type OrgAccessRequirement,
} from './org-access.metadata';

export { ORG_ACCESS_REQUIREMENT_KEY, type OrgAccessRequirement };

export function OrgRoles(
  roles: MembershipRole[],
  options?: { source?: 'params' | 'body' | 'query'; key?: string },
): MethodDecorator & ClassDecorator {
  const requirement: OrgAccessRequirement = {
    kind: 'ORG_ROLE',
    roles,
    source: options?.source ?? 'params',
    key: options?.key ?? 'organizationId',
  };

  return applyDecorators(
    SetMetadata(ORG_ACCESS_REQUIREMENT_KEY, requirement),
    UseGuards(OrgRoleGuard),
    ApiForbiddenResponse({ description: 'Insufficient organization role' }),
  );
}

export function AthleteAccess(
  mode: 'READ' | 'WRITE',
  key = 'athleteId',
): MethodDecorator {
  const requirement: OrgAccessRequirement = {
    kind: 'ATHLETE',
    mode,
    key,
  };

  return applyDecorators(
    SetMetadata(ORG_ACCESS_REQUIREMENT_KEY, requirement),
    UseGuards(OrgRoleGuard),
    ApiForbiddenResponse({ description: 'Access to athlete profile denied' }),
  );
}

export function extractOrgAccessContext(
  _data: unknown,
  ctx: ExecutionContext,
): OrganizationAccess {
  const request = ctx.switchToHttp().getRequest<Request>();
  return request.orgAccess as OrganizationAccess;
}

export function extractAthleteScope(
  _data: unknown,
  ctx: ExecutionContext,
): AthleteAccessContextValue {
  const request = ctx.switchToHttp().getRequest<Request>();
  return request.athleteAccess as AthleteAccessContextValue;
}

export const OrgAccessContext = createParamDecorator(extractOrgAccessContext);
export const AthleteScope = createParamDecorator(extractAthleteScope);
