import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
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
import type { Paginated } from '../../../../shared/application/paginated';
import { OrganizationService } from '../../application/services/organization.service';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { CurrentUser } from '../decorators/current-user.decorator';
import { OrgRoles } from '../decorators/org-access.decorators';
import { CreateOrganizationDto } from '../dto/create-organization.dto';
import { ListMembersQueryDto } from '../dto/list-members-query.dto';
import { MemberResponseDto } from '../dto/member.response.dto';
import {
  OrganizationResponseDto,
  UserOrganizationResponseDto,
} from '../dto/organization.response.dto';
import type { AuthenticatedUser } from '../types/authenticated-user';

@ApiTags('Organizations')
@ApiBearerAuth()
@Controller('organizations')
export class OrganizationController {
  constructor(private readonly organizationService: OrganizationService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new Club or Selection organization' })
  @ApiCreatedResponse({ type: OrganizationResponseDto })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateOrganizationDto,
  ): Promise<OrganizationResponseDto> {
    const view = await this.organizationService.create(user.userId, dto);
    return OrganizationResponseDto.from(view);
  }

  @Get('mine')
  @ApiOperation({ summary: 'List active organizations and roles of authenticated user' })
  @ApiOkResponse({ type: [UserOrganizationResponseDto] })
  async listMine(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<UserOrganizationResponseDto[]> {
    const views = await this.organizationService.listMine(user.userId);
    return views.map((view) => UserOrganizationResponseDto.from(view));
  }

  @Get(':organizationId')
  @OrgRoles([MembershipRole.ATHLETE, MembershipRole.COACH, MembershipRole.PRESIDENT])
  @ApiOperation({ summary: 'Get organization details' })
  @ApiOkResponse({ type: OrganizationResponseDto })
  async getById(
    @Param('organizationId') organizationId: string,
  ): Promise<OrganizationResponseDto> {
    const view = await this.organizationService.getById(organizationId);
    return OrganizationResponseDto.from(view);
  }

  @Get(':organizationId/members')
  @OrgRoles([MembershipRole.COACH, MembershipRole.PRESIDENT])
  @ApiOperation({ summary: 'List members of an organization with filters and pagination' })
  @ApiOkResponse({ description: 'Paginated organization members' })
  async listMembers(
    @Param('organizationId') organizationId: string,
    @Query() query: ListMembersQueryDto,
  ): Promise<Paginated<MemberResponseDto>> {
    const page = await this.organizationService.listMembers(
      organizationId,
      { status: query.status, role: query.role },
      { limit: query.limit, offset: query.offset },
    );
    return MemberResponseDto.fromPage(page);
  }
}
