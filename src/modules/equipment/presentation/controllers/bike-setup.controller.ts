import {
  Body,
  Controller,
  Delete,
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
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { type AuthenticatedUser, CurrentUser } from '../../../iam';
import { BikeSetupService } from '../../application/services/bike-setup.service';
import { BikeSetupResponseDto } from '../dto/bike-setup.response.dto';
import { CreateBikeSetupDto } from '../dto/create-bike-setup.dto';
import { ListBikeSetupsQueryDto } from '../dto/list-bike-setups-query.dto';
import { UpdateBikeSetupDto } from '../dto/update-bike-setup.dto';

@ApiTags('Equipment')
@ApiBearerAuth()
@Controller('equipment/bike-setups')
export class BikeSetupController {
  constructor(private readonly bikeSetupService: BikeSetupService) {}

  @Get()
  @ApiOperation({ summary: 'List bike setups owned by the authenticated athlete' })
  @ApiOkResponse({ type: [BikeSetupResponseDto] })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListBikeSetupsQueryDto,
  ): Promise<BikeSetupResponseDto[]> {
    const views = await this.bikeSetupService.list(
      user.athleteProfileId,
      query.includeArchived,
    );
    return views.map((view) => BikeSetupResponseDto.from(view));
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a bike setup for the authenticated athlete' })
  @ApiCreatedResponse({ type: BikeSetupResponseDto })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateBikeSetupDto,
  ): Promise<BikeSetupResponseDto> {
    const view = await this.bikeSetupService.create(user.athleteProfileId, dto);
    return BikeSetupResponseDto.from(view);
  }

  @Get(':bikeSetupId')
  @ApiOperation({ summary: 'Get a single bike setup owned by the authenticated athlete' })
  @ApiOkResponse({ type: BikeSetupResponseDto })
  async getOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('bikeSetupId', new ParseUUIDPipe()) bikeSetupId: string,
  ): Promise<BikeSetupResponseDto> {
    const view = await this.bikeSetupService.getOwned(user.athleteProfileId, bikeSetupId);
    return BikeSetupResponseDto.from(view);
  }

  @Patch(':bikeSetupId')
  @ApiOperation({
    summary:
      'Partially update an owned bike setup (including atomic primary promotion via { isPrimary: true })',
  })
  @ApiOkResponse({ type: BikeSetupResponseDto })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('bikeSetupId', new ParseUUIDPipe()) bikeSetupId: string,
    @Body() dto: UpdateBikeSetupDto,
  ): Promise<BikeSetupResponseDto> {
    const view = await this.bikeSetupService.update(
      user.athleteProfileId,
      bikeSetupId,
      dto,
    );
    return BikeSetupResponseDto.from(view);
  }

  @Delete(':bikeSetupId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Archive an owned bike setup preserving historical snapshots' })
  @ApiNoContentResponse()
  async archive(
    @CurrentUser() user: AuthenticatedUser,
    @Param('bikeSetupId', new ParseUUIDPipe()) bikeSetupId: string,
  ): Promise<void> {
    await this.bikeSetupService.archive(user.athleteProfileId, bikeSetupId);
  }
}
