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
import { TrainingCycleService } from '../../application/services/training-cycle.service';
import { CreateTrainingCycleDto } from '../dto/create-training-cycle.dto';
import { ListTrainingCyclesQueryDto } from '../dto/list-training-cycles-query.dto';
import { TrainingCycleResponseDto } from '../dto/training-cycle.response.dto';
import { UpdateTrainingCycleDto } from '../dto/update-training-cycle.dto';

@ApiTags('Training Cycles')
@ApiBearerAuth()
@Controller('training/cycles')
export class TrainingCycleController {
  constructor(private readonly cycleService: TrainingCycleService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create an organization or personal training cycle' })
  @ApiCreatedResponse({ type: TrainingCycleResponseDto })
  async createTrainingCycle(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateTrainingCycleDto,
  ): Promise<TrainingCycleResponseDto> {
    const view = await this.cycleService.createCycle(
      { userId: user.userId, athleteProfileId: user.athleteProfileId },
      dto,
    );
    return TrainingCycleResponseDto.from(view);
  }

  @Get()
  @ApiOperation({ summary: 'List training cycles for an organization or personal cycles' })
  @ApiOkResponse({ type: [TrainingCycleResponseDto] })
  async listTrainingCycles(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListTrainingCyclesQueryDto,
  ): Promise<TrainingCycleResponseDto[]> {
    const views = await this.cycleService.listCycles(
      { userId: user.userId, athleteProfileId: user.athleteProfileId },
      query.organizationId,
    );
    return views.map((view) => TrainingCycleResponseDto.from(view));
  }

  @Patch(':cycleId')
  @ApiOperation({ summary: 'Partially update an organization or personal training cycle' })
  @ApiOkResponse({ type: TrainingCycleResponseDto })
  async updateTrainingCycle(
    @CurrentUser() user: AuthenticatedUser,
    @Param('cycleId', new ParseUUIDPipe()) cycleId: string,
    @Body() dto: UpdateTrainingCycleDto,
  ): Promise<TrainingCycleResponseDto> {
    const view = await this.cycleService.updateCycle(
      { userId: user.userId, athleteProfileId: user.athleteProfileId },
      cycleId,
      dto,
    );
    return TrainingCycleResponseDto.from(view);
  }
}
