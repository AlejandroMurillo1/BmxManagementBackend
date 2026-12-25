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
import {
  AthleteAccess,
  type AthleteAccessContextValue,
  AthleteScope,
  type AuthenticatedUser,
  CurrentUser,
} from '../../../iam';
import { OneRmService } from '../../application/services/one-rm.service';
import { CreateOneRmDto } from '../dto/create-one-rm.dto';
import { ListOneRmQueryDto } from '../dto/list-one-rm-query.dto';
import {
  OneRmResponseDto,
  PaginatedOneRmsResponseDto,
} from '../dto/one-rm.response.dto';

@ApiTags('Physical 1RM Records')
@ApiBearerAuth()
@Controller('physical/athletes/:athleteId/one-rms')
export class OneRmController {
  constructor(private readonly oneRmService: OneRmService) {}

  @Post()
  @AthleteAccess('WRITE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Record an athlete 1RM strength test with automatic staff verification and historical relative strength ratio',
  })
  @ApiCreatedResponse({ type: OneRmResponseDto })
  async recordStrengthTest(
    @CurrentUser() user: AuthenticatedUser,
    @Param('athleteId', new ParseUUIDPipe()) athleteId: string,
    @Body() dto: CreateOneRmDto,
  ): Promise<OneRmResponseDto> {
    const view = await this.oneRmService.recordStrengthTest(
      { userId: user.userId, athleteProfileId: user.athleteProfileId },
      athleteId,
      dto,
    );
    return OneRmResponseDto.from(view);
  }

  @Get()
  @AthleteAccess('READ')
  @ApiOperation({
    summary:
      'List paginated 1RM strength records of an athlete with historical relative strength ratios',
  })
  @ApiOkResponse({ type: PaginatedOneRmsResponseDto })
  async listAthleteOneRms(
    @Param('athleteId', new ParseUUIDPipe()) athleteId: string,
    @AthleteScope() athleteAccess: AthleteAccessContextValue,
    @Query() query: ListOneRmQueryDto,
  ): Promise<PaginatedOneRmsResponseDto> {
    const page = await this.oneRmService.listAthleteOneRms(
      athleteId,
      athleteAccess.scope,
      {
        ...(query.exerciseId !== undefined ? { exerciseId: query.exerciseId } : {}),
        ...(query.from !== undefined ? { from: query.from } : {}),
        ...(query.to !== undefined ? { to: query.to } : {}),
        ...(query.verifiedOnly !== undefined
          ? { verifiedOnly: query.verifiedOnly }
          : {}),
        limit: query.limit,
        offset: query.offset,
      },
    );
    return PaginatedOneRmsResponseDto.from(page);
  }
}
