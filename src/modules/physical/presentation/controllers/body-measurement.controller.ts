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
import { BodyMeasurementService } from '../../application/services/body-measurement.service';
import {
  BodyMeasurementResponseDto,
  PaginatedBodyMeasurementsResponseDto,
} from '../dto/body-measurement.response.dto';
import { CreateBodyMeasurementDto } from '../dto/create-body-measurement.dto';
import { ListBodyMeasurementsQueryDto } from '../dto/list-body-measurements-query.dto';

@ApiTags('Physical Body Measurements')
@ApiBearerAuth()
@Controller('physical/athletes/:athleteId/body-measurements')
export class BodyMeasurementController {
  constructor(private readonly bodyMeasurementService: BodyMeasurementService) {}

  @Post()
  @AthleteAccess('WRITE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Record an anthropometric body measurement for an athlete',
  })
  @ApiCreatedResponse({ type: BodyMeasurementResponseDto })
  async recordBodyMeasurement(
    @CurrentUser() user: AuthenticatedUser,
    @Param('athleteId', new ParseUUIDPipe()) athleteId: string,
    @Body() dto: CreateBodyMeasurementDto,
  ): Promise<BodyMeasurementResponseDto> {
    const view = await this.bodyMeasurementService.recordBodyMeasurement(
      { userId: user.userId, athleteProfileId: user.athleteProfileId },
      athleteId,
      dto,
    );
    return BodyMeasurementResponseDto.from(view);
  }

  @Get()
  @AthleteAccess('READ')
  @ApiOperation({
    summary: 'List paginated anthropometric body measurements of an athlete',
  })
  @ApiOkResponse({ type: PaginatedBodyMeasurementsResponseDto })
  async listAthleteBodyMeasurements(
    @Param('athleteId', new ParseUUIDPipe()) athleteId: string,
    @AthleteScope() athleteAccess: AthleteAccessContextValue,
    @Query() query: ListBodyMeasurementsQueryDto,
  ): Promise<PaginatedBodyMeasurementsResponseDto> {
    const page = await this.bodyMeasurementService.listAthleteBodyMeasurements(
      athleteId,
      athleteAccess.scope,
      {
        ...(query.from !== undefined ? { from: query.from } : {}),
        ...(query.to !== undefined ? { to: query.to } : {}),
        limit: query.limit,
        offset: query.offset,
      },
    );
    return PaginatedBodyMeasurementsResponseDto.from(page);
  }
}
