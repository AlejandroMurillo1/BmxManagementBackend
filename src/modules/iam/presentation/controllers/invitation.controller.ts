import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { OrganizationAccess } from '../../application/iam.facade.types';
import { InvitationService } from '../../application/services/invitation.service';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { CurrentUser } from '../decorators/current-user.decorator';
import { OrgAccessContext, OrgRoles } from '../decorators/org-access.decorators';
import { AcceptInvitationDto } from '../dto/accept-invitation.dto';
import { CreateInvitationDto } from '../dto/create-invitation.dto';
import {
  CreatedInvitationResponseDto,
  InvitationResponseDto,
} from '../dto/invitation.response.dto';
import { ListInvitationsQueryDto } from '../dto/list-invitations-query.dto';
import { MembershipResponseDto } from '../dto/member.response.dto';
import type { AuthenticatedUser } from '../types/authenticated-user';

@ApiTags('Invitations')
@ApiBearerAuth()
@Controller()
export class InvitationController {
  constructor(private readonly invitationService: InvitationService) {}

  @Post('organizations/:organizationId/invitations')
  @OrgRoles([MembershipRole.COACH, MembershipRole.PRESIDENT])
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Issue an organization invitation returning one-time plain token' })
  @ApiCreatedResponse({ type: CreatedInvitationResponseDto })
  async create(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: AuthenticatedUser,
    @OrgAccessContext() orgAccess: OrganizationAccess,
    @Body() dto: CreateInvitationDto,
  ): Promise<CreatedInvitationResponseDto> {
    const view = await this.invitationService.create(
      { userId: user.userId, roles: orgAccess.roles },
      organizationId,
      dto,
    );
    return CreatedInvitationResponseDto.from(view);
  }

  @Get('organizations/:organizationId/invitations')
  @OrgRoles([MembershipRole.COACH, MembershipRole.PRESIDENT])
  @ApiOperation({ summary: 'List organization invitations' })
  @ApiOkResponse({ type: [InvitationResponseDto] })
  async list(
    @Param('organizationId') organizationId: string,
    @Query() query: ListInvitationsQueryDto,
  ): Promise<InvitationResponseDto[]> {
    const views = await this.invitationService.list(organizationId, query.status);
    return views.map((view) => InvitationResponseDto.from(view));
  }

  @Post('organizations/:organizationId/invitations/:invitationId/revoke')
  @OrgRoles([MembershipRole.COACH, MembershipRole.PRESIDENT])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke a pending organization invitation' })
  @ApiOkResponse({ type: InvitationResponseDto })
  async revoke(
    @Param('organizationId') organizationId: string,
    @Param('invitationId', new ParseUUIDPipe()) invitationId: string,
    @CurrentUser() user: AuthenticatedUser,
    @OrgAccessContext() orgAccess: OrganizationAccess,
  ): Promise<InvitationResponseDto> {
    const view = await this.invitationService.revoke(
      { userId: user.userId, roles: orgAccess.roles },
      organizationId,
      invitationId,
    );
    return InvitationResponseDto.from(view);
  }

  @Post('invitations/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept an invitation using its plain token' })
  @ApiOkResponse({ type: MembershipResponseDto })
  async accept(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AcceptInvitationDto,
  ): Promise<MembershipResponseDto> {
    const view = await this.invitationService.accept(
      { userId: user.userId, email: user.email },
      dto.token,
    );
    return MembershipResponseDto.from(view);
  }
}
