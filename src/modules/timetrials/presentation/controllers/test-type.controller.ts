import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
import {
  type AuthenticatedUser,
  CurrentUser,
  MembershipRole,
  OrgRoles,
} from '../../../iam';
import { TestTypeService } from '../../application/services/test-type.service';
import { CreateTestTypeDto } from '../dto/create-test-type.dto';
import { ListTestTypesQueryDto } from '../dto/list-test-types-query.dto';
import { TestTypeResponseDto } from '../dto/test-type.response.dto';

@ApiTags('Time Trial Test Types')
@ApiBearerAuth()
@Controller('timetrials/test-types')
export class TestTypeController {
  constructor(private readonly testTypeService: TestTypeService) {}

  @Get()
  @ApiOperation({
    summary:
      'List system default test types and optional organization-specific custom test types',
  })
  @ApiOkResponse({ type: [TestTypeResponseDto] })
  async listAvailableTestTypes(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListTestTypesQueryDto,
  ): Promise<TestTypeResponseDto[]> {
    const views = await this.testTypeService.listAvailableTestTypes(
      user.userId,
      query.organizationId,
    );
    return views.map((view) => TestTypeResponseDto.from(view));
  }

  @Post()
  @OrgRoles([MembershipRole.COACH, MembershipRole.PRESIDENT], {
    source: 'body',
    key: 'organizationId',
  })
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a custom test type for an organization (COACH or PRESIDENT)',
  })
  @ApiCreatedResponse({ type: TestTypeResponseDto })
  async createOrganizationTestType(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateTestTypeDto,
  ): Promise<TestTypeResponseDto> {
    const view = await this.testTypeService.createOrganizationTestType(user.userId, dto);
    return TestTypeResponseDto.from(view);
  }
}
