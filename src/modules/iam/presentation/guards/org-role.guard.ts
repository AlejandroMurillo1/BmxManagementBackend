import {
  BadRequestException,
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { UnauthorizedError } from '../../../../shared/domain/errors/domain-error';
import { IamFacade } from '../../application/iam.facade';
import { IamErrors } from '../../domain/errors/iam.errors';
import {
  ORG_ACCESS_REQUIREMENT_KEY,
  type OrgAccessRequirement,
} from '../decorators/org-access.metadata';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class OrgRoleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly iamFacade: IamFacade,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requirement = this.reflector.getAllAndOverride<
      OrgAccessRequirement | undefined
    >(ORG_ACCESS_REQUIREMENT_KEY, [context.getHandler(), context.getClass()]);

    if (!requirement) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const user = request.user;
    if (!user) {
      throw new UnauthorizedError('UNAUTHORIZED', 'Authentication is required');
    }

    if (requirement.kind === 'ORG_ROLE') {
      return this.verifyOrganizationRole(request, user.userId, requirement);
    }

    return this.verifyAthleteAccess(request, user.userId, requirement);
  }

  private async verifyOrganizationRole(
    request: Request,
    userId: string,
    requirement: Extract<OrgAccessRequirement, { kind: 'ORG_ROLE' }>,
  ): Promise<boolean> {
    const container = (request[requirement.source] ?? {}) as Record<string, unknown>;
    const rawOrgId = container[requirement.key];

    if (typeof rawOrgId !== 'string' || rawOrgId.trim().length === 0) {
      throw new BadRequestException({
        code: 'ORGANIZATION_ID_REQUIRED',
        message: `Missing required organization identifier "${requirement.key}"`,
      });
    }
    if (!UUID_PATTERN.test(rawOrgId)) {
      throw new BadRequestException({
        code: 'INVALID_ORGANIZATION_ID',
        message: `Organization identifier "${requirement.key}" must be a valid UUID`,
      });
    }

    const organization = await this.iamFacade.getOrganization(rawOrgId);
    if (!organization) {
      throw IamErrors.organizationNotFound();
    }
    if (!organization.isActive) {
      throw IamErrors.organizationInactive();
    }

    const access = await this.iamFacade.getOrganizationAccess(userId, rawOrgId);
    const activeRoles = access?.roles ?? [];
    const hasRequiredRole = requirement.roles.some((required) =>
      activeRoles.includes(required),
    );

    if (!hasRequiredRole || !access) {
      throw IamErrors.insufficientOrgRole();
    }

    request.orgAccess = access;
    return true;
  }

  private async verifyAthleteAccess(
    request: Request,
    userId: string,
    requirement: Extract<OrgAccessRequirement, { kind: 'ATHLETE' }>,
  ): Promise<boolean> {
    const params = (request.params ?? {}) as Record<string, unknown>;
    const rawAthleteId = params[requirement.key];

    if (typeof rawAthleteId !== 'string' || !UUID_PATTERN.test(rawAthleteId)) {
      throw new BadRequestException({
        code: 'INVALID_ATHLETE_ID',
        message: `Athlete identifier "${requirement.key}" must be a valid UUID`,
      });
    }

    const profile = await this.iamFacade.getAthleteProfile(rawAthleteId);
    if (!profile) {
      throw IamErrors.athleteProfileNotFound();
    }

    if (requirement.mode === 'WRITE') {
      const allowed = await this.iamFacade.canManageAthlete(userId, rawAthleteId);
      if (!allowed) {
        throw IamErrors.athleteAccessDenied();
      }
      return true;
    }

    const scope = await this.iamFacade.getAthleteReadScope(userId, rawAthleteId);
    if (scope.kind === 'NONE') {
      throw IamErrors.athleteAccessDenied();
    }

    request.athleteAccess = {
      athleteProfileId: rawAthleteId,
      scope,
    };
    return true;
  }
}
