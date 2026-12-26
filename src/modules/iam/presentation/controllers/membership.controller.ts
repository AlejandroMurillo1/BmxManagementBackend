import {
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { OrganizationAccess } from '../../application/iam.facade.types';
import { MembershipService } from '../../application/services/membership.service';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { CurrentUser } from '../decorators/current-user.decorator';
import { OrgAccessContext, OrgRoles } from '../decorators/org-access.decorators';
import { MembershipResponseDto } from '../dto/member.response.dto';
import type { AuthenticatedUser } from '../types/authenticated-user';

@ApiTags('Memberships')
@ApiBearerAuth()
@Controller('organizations/:organizationId')
export class MembershipController {
  constructor(private readonly membershipService: MembershipService) {}

  @Post('memberships/:membershipId/revoke')
  @OrgRoles([MembershipRole.COACH, MembershipRole.PRESIDENT])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke an active membership immediately without deleting athlete history' })
  @ApiOkResponse({ type: MembershipResponseDto })
  async revoke(
    @Param('organizationId') organizationId: string,
    @Param('membershipId', new ParseUUIDPipe()) membershipId: string,
    @CurrentUser() user: AuthenticatedUser,
    @OrgAccessContext() orgAccess: OrganizationAccess,
  ): Promise<MembershipResponseDto> {
    const view = await this.membershipService.revoke(
      { userId: user.userId, roles: orgAccess.roles },
      organizationId,
      membershipId,
    );
    return MembershipResponseDto.from(view);
  }

  @Post('leave')
  @OrgRoles([MembershipRole.ATHLETE, MembershipRole.COACH, MembershipRole.PRESIDENT])
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Voluntarily leave an organization' })
  @ApiNoContentResponse()
  async leave(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.membershipService.leave(user.userId, organizationId);
  }
}
