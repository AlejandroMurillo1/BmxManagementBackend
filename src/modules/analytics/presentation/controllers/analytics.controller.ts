import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  AthleteAccess,
  type AthleteAccessContextValue,
  AthleteScope,
  MembershipRole,
  OrgAccessContext,
  type OrganizationAccess,
  OrgRoles,
} from '../../../iam';
import { AthleteAnalyticsService } from '../../application/services/athlete-analytics.service';
import { DashboardService } from '../../application/services/dashboard.service';
import { LeaderboardService } from '../../application/services/leaderboard.service';
import { AthleteDashboardResponseDto } from '../dto/athlete-dashboard.response.dto';
import { CoachDashboardResponseDto } from '../dto/coach-dashboard.response.dto';
import { DashboardQueryDto } from '../dto/dashboard-query.dto';
import { EvolutionPointResponseDto } from '../dto/evolution.response.dto';
import { EvolutionQueryDto } from '../dto/evolution-query.dto';
import { PaginatedLeaderboardResponseDto } from '../dto/leaderboard.response.dto';
import { LeaderboardQueryDto } from '../dto/leaderboard-query.dto';
import { PersonalRecordResponseDto } from '../dto/personal-record.response.dto';
import { PrQueryDto } from '../dto/pr-query.dto';
import { RecoveryAnalysisResponseDto } from '../dto/recovery-analysis.response.dto';

@ApiTags('Analytics & Dashboards')
@ApiBearerAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(
    private readonly athleteAnalyticsService: AthleteAnalyticsService,
    private readonly leaderboardService: LeaderboardService,
    private readonly dashboardService: DashboardService,
  ) {}

  @Get('athletes/:athleteId/evolution')
  @AthleteAccess('READ')
  @ApiOperation({
    summary:
      'Retrieve time trial evolution curve of an athlete filtered by hierarchical read scope',
  })
  @ApiOkResponse({ type: [EvolutionPointResponseDto] })
  async getAthleteEvolutionCurve(
    @Param('athleteId', new ParseUUIDPipe()) athleteId: string,
    @AthleteScope() athleteAccess: AthleteAccessContextValue,
    @Query() query: EvolutionQueryDto,
  ): Promise<EvolutionPointResponseDto[]> {
    const views = await this.athleteAnalyticsService.getAthleteEvolutionCurve(
      athleteId,
      athleteAccess.scope,
      {
        ...(query.trackId !== undefined ? { trackId: query.trackId } : {}),
        ...(query.testTypeId !== undefined ? { testTypeId: query.testTypeId } : {}),
        ...(query.timingMethod !== undefined
          ? { timingMethod: query.timingMethod }
          : {}),
        ...(query.from !== undefined ? { from: new Date(query.from) } : {}),
        ...(query.to !== undefined ? { to: new Date(query.to) } : {}),
      },
    );
    return views.map((view) => EvolutionPointResponseDto.from(view));
  }

  @Get('athletes/:athleteId/prs')
  @AthleteAccess('READ')
  @ApiOperation({
    summary:
      'Retrieve Personal Records (PRs) per track and test type including frozen bike_snapshot',
  })
  @ApiOkResponse({ type: [PersonalRecordResponseDto] })
  async getAthletePersonalRecords(
    @Param('athleteId', new ParseUUIDPipe()) athleteId: string,
    @AthleteScope() athleteAccess: AthleteAccessContextValue,
    @Query() query: PrQueryDto,
  ): Promise<PersonalRecordResponseDto[]> {
    const views = await this.athleteAnalyticsService.getAthletePersonalRecords(
      athleteId,
      athleteAccess.scope,
      {
        ...(query.trackId !== undefined ? { trackId: query.trackId } : {}),
        ...(query.testTypeId !== undefined ? { testTypeId: query.testTypeId } : {}),
      },
    );
    return views.map((view) => PersonalRecordResponseDto.from(view));
  }

  @Get('athletes/:athleteId/blocks/:blockId/recovery')
  @AthleteAccess('READ')
  @ApiOperation({
    summary:
      'Analyze consecutive round-to-round recovery and physiological rest buckets inside a time trial block',
  })
  @ApiOkResponse({ type: RecoveryAnalysisResponseDto })
  async analyzeAthleteBlockRecovery(
    @Param('athleteId', new ParseUUIDPipe()) athleteId: string,
    @Param('blockId', new ParseUUIDPipe()) blockId: string,
    @AthleteScope() athleteAccess: AthleteAccessContextValue,
  ): Promise<RecoveryAnalysisResponseDto> {
    const view = await this.athleteAnalyticsService.analyzeAthleteBlockRecovery(
      athleteId,
      blockId,
      athleteAccess.scope,
    );
    return RecoveryAnalysisResponseDto.from(view);
  }

  @Get('organizations/:organizationId/leaderboard')
  @OrgRoles([
    MembershipRole.ATHLETE,
    MembershipRole.COACH,
    MembershipRole.PRESIDENT,
  ])
  @ApiOperation({
    summary:
      'Retrieve ranked organization leaderboard (SELECTION > CLUB) filtered by track, test type, gender, category and timing method',
  })
  @ApiOkResponse({ type: PaginatedLeaderboardResponseDto })
  async getOrganizationLeaderboard(
    @OrgAccessContext() orgAccess: OrganizationAccess,
    @Query() query: LeaderboardQueryDto,
  ): Promise<PaginatedLeaderboardResponseDto> {
    const page = await this.leaderboardService.getOrganizationLeaderboard(
      orgAccess,
      {
        trackId: query.trackId,
        testTypeId: query.testTypeId,
        ...(query.gender !== undefined ? { gender: query.gender } : {}),
        ...(query.category !== undefined ? { category: query.category } : {}),
        ...(query.timingMethod !== undefined
          ? { timingMethod: query.timingMethod }
          : {}),
        ...(query.from !== undefined ? { from: new Date(query.from) } : {}),
        ...(query.to !== undefined ? { to: new Date(query.to) } : {}),
        limit: query.limit,
        offset: query.offset,
      },
    );
    return PaginatedLeaderboardResponseDto.from(page);
  }

  @Get('athletes/:athleteId/dashboard')
  @AthleteAccess('READ')
  @ApiOperation({
    summary:
      'Retrieve consolidated athlete dashboard (D14 attendance rate, sRPE training load, PRs and relative strength)',
  })
  @ApiOkResponse({ type: AthleteDashboardResponseDto })
  async getAthleteDashboard(
    @Param('athleteId', new ParseUUIDPipe()) athleteId: string,
    @AthleteScope() athleteAccess: AthleteAccessContextValue,
    @Query() query: DashboardQueryDto,
  ): Promise<AthleteDashboardResponseDto> {
    const view = await this.dashboardService.getAthleteDashboard(
      athleteId,
      athleteAccess.scope,
      query.days,
    );
    return AthleteDashboardResponseDto.from(view);
  }

  @Get('organizations/:organizationId/coach-dashboard')
  @OrgRoles([MembershipRole.COACH, MembershipRole.PRESIDENT])
  @ApiOperation({
    summary:
      'Retrieve consolidated coach/president organization dashboard with 7-day high-fatigue alerts (rpe >= 8)',
  })
  @ApiOkResponse({ type: CoachDashboardResponseDto })
  async getCoachOrganizationDashboard(
    @OrgAccessContext() orgAccess: OrganizationAccess,
    @Query() query: DashboardQueryDto,
  ): Promise<CoachDashboardResponseDto> {
    const view = await this.dashboardService.getCoachOrganizationDashboard(
      orgAccess,
      query.days,
    );
    return CoachDashboardResponseDto.from(view);
  }
}
