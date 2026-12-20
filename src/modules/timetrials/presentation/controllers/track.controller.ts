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
import { type AuthenticatedUser, CurrentUser } from '../../../iam';
import { TrackService } from '../../application/services/track.service';
import { CreateTrackDto } from '../dto/create-track.dto';
import { ListTracksQueryDto } from '../dto/list-tracks-query.dto';
import { TrackResponseDto } from '../dto/track.response.dto';

@ApiTags('BMX Tracks')
@ApiBearerAuth()
@Controller('timetrials/tracks')
export class TrackController {
  constructor(private readonly trackService: TrackService) {}

  @Get()
  @ApiOperation({ summary: 'List verified and community BMX tracks with optional filters' })
  @ApiOkResponse({ type: [TrackResponseDto] })
  async listTracks(@Query() query: ListTracksQueryDto): Promise<TrackResponseDto[]> {
    const views = await this.trackService.listTracks({
      ...(query.city !== undefined ? { city: query.city } : {}),
      ...(query.verifiedOnly !== undefined ? { verifiedOnly: query.verifiedOnly } : {}),
    });
    return views.map((view) => TrackResponseDto.from(view));
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new unverified community BMX track' })
  @ApiCreatedResponse({ type: TrackResponseDto })
  async createCommunityTrack(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateTrackDto,
  ): Promise<TrackResponseDto> {
    const view = await this.trackService.createCommunityTrack(user.userId, dto);
    return TrackResponseDto.from(view);
  }
}
