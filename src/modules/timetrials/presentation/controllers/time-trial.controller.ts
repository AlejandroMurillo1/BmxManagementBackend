import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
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
  AthleteAccess,
  type AthleteAccessContextValue,
  AthleteScope,
  type AuthenticatedUser,
  CurrentUser,
} from '../../../iam';
import { TimeTrialQueryService } from '../../application/services/time-trial-query.service';
import { TimeTrialRecordingService } from '../../application/services/time-trial-recording.service';
import { CreateTimeTrialBlockDto } from '../dto/create-time-trial-block.dto';
import { InvalidateRoundDto } from '../dto/invalidate-round.dto';
import { ListRoundsQueryDto } from '../dto/list-rounds-query.dto';
import { RecordTimeTrialRoundDto } from '../dto/record-time-trial-round.dto';
import {
  TimeTrialBlockResponseDto,
  TimeTrialBlockSummaryResponseDto,
} from '../dto/time-trial-block.response.dto';
import {
  PaginatedTimeTrialRoundsResponseDto,
  TimeTrialRoundResponseDto,
} from '../dto/time-trial-round.response.dto';

@ApiTags('Time Trials')
@ApiBearerAuth()
@Controller('timetrials')
export class TimeTrialController {
  constructor(
    private readonly recordingService: TimeTrialRecordingService,
    private readonly queryService: TimeTrialQueryService,
  ) {}

  @Post('sessions/:sessionId/blocks')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a time trial block inside a training session',
  })
  @ApiCreatedResponse({ type: TimeTrialBlockSummaryResponseDto })
  async createSessionTimeTrialBlock(
    @CurrentUser() user: AuthenticatedUser,
    @Param('sessionId', new ParseUUIDPipe()) sessionId: string,
    @Body() dto: CreateTimeTrialBlockDto,
  ): Promise<TimeTrialBlockSummaryResponseDto> {
    const view = await this.recordingService.createSessionBlock(
      { userId: user.userId, athleteProfileId: user.athleteProfileId },
      sessionId,
      dto,
    );
    return TimeTrialBlockSummaryResponseDto.fromSummary(view);
  }

  @Get('sessions/:sessionId/blocks')
  @ApiOperation({
    summary:
      'List time trial blocks of a training session with role- and visibility-filtered rounds',
  })
  @ApiOkResponse({ type: [TimeTrialBlockResponseDto] })
  async listSessionTimeTrialBlocks(
    @CurrentUser() user: AuthenticatedUser,
    @Param('sessionId', new ParseUUIDPipe()) sessionId: string,
  ): Promise<TimeTrialBlockResponseDto[]> {
    const views = await this.queryService.listSessionBlocksWithVisibleRounds(
      { userId: user.userId, athleteProfileId: user.athleteProfileId },
      sessionId,
    );
    return views.map((view) => TimeTrialBlockResponseDto.fromDetail(view));
  }

  @Post('blocks/:blockId/rounds')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Record an online time trial round in milliseconds freezing an immutable bike_snapshot',
  })
  @ApiCreatedResponse({ type: TimeTrialRoundResponseDto })
  async recordBlockTimeTrialRound(
    @CurrentUser() user: AuthenticatedUser,
    @Param('blockId', new ParseUUIDPipe()) blockId: string,
    @Body() dto: RecordTimeTrialRoundDto,
  ): Promise<TimeTrialRoundResponseDto> {
    const { recordedAt, ...rest } = dto;
    const view = await this.recordingService.recordBlockRound(
      { userId: user.userId, athleteProfileId: user.athleteProfileId },
      blockId,
      {
        ...rest,
        ...(recordedAt !== undefined ? { recordedAt: new Date(recordedAt) } : {}),
      },
    );
    return TimeTrialRoundResponseDto.from(view);
  }

  @Get('athletes/:athleteId/rounds')
  @AthleteAccess('READ')
  @ApiOperation({
    summary:
      'List paginated time trial rounds of an athlete filtered by hierarchical read scope (SELECTION > CLUB)',
  })
  @ApiOkResponse({ type: PaginatedTimeTrialRoundsResponseDto })
  async listAthleteTimeTrialRounds(
    @Param('athleteId', new ParseUUIDPipe()) athleteId: string,
    @AthleteScope() athleteAccess: AthleteAccessContextValue,
    @Query() query: ListRoundsQueryDto,
  ): Promise<PaginatedTimeTrialRoundsResponseDto> {
    const page = await this.queryService.listAthleteRoundsByScope(
      athleteId,
      athleteAccess.scope,
      {
        ...(query.trackId !== undefined ? { trackId: query.trackId } : {}),
        ...(query.testTypeId !== undefined ? { testTypeId: query.testTypeId } : {}),
        ...(query.from !== undefined ? { from: new Date(query.from) } : {}),
        ...(query.to !== undefined ? { to: new Date(query.to) } : {}),
        ...(query.includeInvalid !== undefined
          ? { includeInvalid: query.includeInvalid }
          : {}),
        limit: query.limit,
        offset: query.offset,
      },
    );
    return PaginatedTimeTrialRoundsResponseDto.from(page);
  }

  @Patch('rounds/:roundId')
  @ApiOperation({
    summary:
      'Invalidate a recorded time trial round with an audited reason without mutating historical timing or bike_snapshot',
  })
  @ApiOkResponse({ type: TimeTrialRoundResponseDto })
  async invalidateTimeTrialRound(
    @CurrentUser() user: AuthenticatedUser,
    @Param('roundId', new ParseUUIDPipe()) roundId: string,
    @Body() dto: InvalidateRoundDto,
  ): Promise<TimeTrialRoundResponseDto> {
    const view = await this.queryService.invalidateRecordedRound(
      { userId: user.userId, athleteProfileId: user.athleteProfileId },
      roundId,
      dto.invalidationReason,
    );
    return TimeTrialRoundResponseDto.from(view);
  }
}
