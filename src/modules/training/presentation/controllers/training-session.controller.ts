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
import { type AuthenticatedUser, CurrentUser } from '../../../iam';
import {
  TrainingSessionService,
  type UpdateTrainingSessionServiceInput,
} from '../../application/services/training-session.service';
import { CreateTrainingSessionDto } from '../dto/create-training-session.dto';
import { ListTrainingSessionsQueryDto } from '../dto/list-training-sessions-query.dto';
import {
  PaginatedTrainingSessionsResponseDto,
  TrainingSessionResponseDto,
} from '../dto/training-session.response.dto';
import { UpdateTrainingSessionDto } from '../dto/update-training-session.dto';

@ApiTags('Training Sessions')
@ApiBearerAuth()
@Controller('training/sessions')
export class TrainingSessionController {
  constructor(private readonly sessionService: TrainingSessionService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Create an organization training session (seeding PENDING attendances) or an autonomous PRIVATE session',
  })
  @ApiCreatedResponse({ type: TrainingSessionResponseDto })
  async createTrainingSession(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateTrainingSessionDto,
  ): Promise<TrainingSessionResponseDto> {
    const view = await this.sessionService.createSession(
      { userId: user.userId, athleteProfileId: user.athleteProfileId },
      {
        ...dto,
        scheduledAt: new Date(dto.scheduledAt),
      },
    );
    return TrainingSessionResponseDto.fromDetail(view);
  }

  @Get()
  @ApiOperation({ summary: 'List paginated training sessions for an organization or user' })
  @ApiOkResponse({ type: PaginatedTrainingSessionsResponseDto })
  async listTrainingSessions(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListTrainingSessionsQueryDto,
  ): Promise<PaginatedTrainingSessionsResponseDto> {
    const page = await this.sessionService.listSessions(
      { userId: user.userId, athleteProfileId: user.athleteProfileId },
      {
        ...(query.organizationId !== undefined
          ? { organizationId: query.organizationId }
          : {}),
        ...(query.from !== undefined ? { from: new Date(query.from) } : {}),
        ...(query.to !== undefined ? { to: new Date(query.to) } : {}),
        ...(query.status !== undefined ? { status: query.status } : {}),
        limit: query.limit,
        offset: query.offset,
      },
    );
    return PaginatedTrainingSessionsResponseDto.from(page);
  }

  @Get(':sessionId')
  @ApiOperation({
    summary:
      'Get training session detail including role-scoped attendances and derived sRPE',
  })
  @ApiOkResponse({ type: TrainingSessionResponseDto })
  async getTrainingSessionDetail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('sessionId', new ParseUUIDPipe()) sessionId: string,
  ): Promise<TrainingSessionResponseDto> {
    const view = await this.sessionService.getSessionDetailById(
      { userId: user.userId, athleteProfileId: user.athleteProfileId },
      sessionId,
    );
    return TrainingSessionResponseDto.fromDetail(view);
  }

  @Patch(':sessionId')
  @ApiOperation({
    summary:
      'Partially update training session fields and/or transition lifecycle status (SCHEDULED -> IN_PROGRESS -> COMPLETED | CANCELLED)',
  })
  @ApiOkResponse({ type: TrainingSessionResponseDto })
  async updateTrainingSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('sessionId', new ParseUUIDPipe()) sessionId: string,
    @Body() dto: UpdateTrainingSessionDto,
  ): Promise<TrainingSessionResponseDto> {
    const { scheduledAt, ...rest } = dto;
    const patch: UpdateTrainingSessionServiceInput = {
      ...rest,
      ...(scheduledAt !== undefined ? { scheduledAt: new Date(scheduledAt) } : {}),
    };
    const view = await this.sessionService.updateSession(
      { userId: user.userId, athleteProfileId: user.athleteProfileId },
      sessionId,
      patch,
    );
    return TrainingSessionResponseDto.fromDetail(view);
  }
}
