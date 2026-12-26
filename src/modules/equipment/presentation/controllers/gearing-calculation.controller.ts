import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BikeSetupService } from '../../application/services/bike-setup.service';
import { ComputedGearingResponseDto } from '../dto/computed-gearing.response.dto';
import { GearingCalculationQueryDto } from '../dto/gearing-calculation-query.dto';

@ApiTags('Equipment')
@ApiBearerAuth()
@Controller('equipment/gearing-calculations')
export class GearingCalculationController {
  constructor(private readonly bikeSetupService: BikeSetupService) {}

  @Get()
  @ApiOperation({
    summary:
      'Compute Rollout, Gear Inches (California Gearing) and Gain Ratio without saving a bike setup',
  })
  @ApiOkResponse({ type: ComputedGearingResponseDto })
  async calculate(
    @Query() query: GearingCalculationQueryDto,
  ): Promise<ComputedGearingResponseDto> {
    const gearing = await this.bikeSetupService.calculateGearing(query);
    return ComputedGearingResponseDto.from(gearing);
  }
}
