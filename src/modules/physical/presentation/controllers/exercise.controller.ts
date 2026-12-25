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
import { ExerciseService } from '../../application/services/exercise.service';
import { CreateExerciseDto } from '../dto/create-exercise.dto';
import { ExerciseResponseDto } from '../dto/exercise.response.dto';
import { ListExercisesQueryDto } from '../dto/list-exercises-query.dto';

@ApiTags('Physical Exercises')
@ApiBearerAuth()
@Controller('physical/exercises')
export class ExerciseController {
  constructor(private readonly exerciseService: ExerciseService) {}

  @Get()
  @ApiOperation({
    summary:
      'List system default exercises and optional organization-specific custom exercises',
  })
  @ApiOkResponse({ type: [ExerciseResponseDto] })
  async listAvailableExercises(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListExercisesQueryDto,
  ): Promise<ExerciseResponseDto[]> {
    const views = await this.exerciseService.listAvailableExercises(
      user.userId,
      query.organizationId,
    );
    return views.map((view) => ExerciseResponseDto.from(view));
  }

  @Post()
  @OrgRoles([MembershipRole.COACH, MembershipRole.PRESIDENT], {
    source: 'body',
    key: 'organizationId',
  })
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a custom exercise for an organization (COACH or PRESIDENT)',
  })
  @ApiCreatedResponse({ type: ExerciseResponseDto })
  async createOrganizationExercise(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateExerciseDto,
  ): Promise<ExerciseResponseDto> {
    const view = await this.exerciseService.createOrganizationExercise(
      user.userId,
      dto,
    );
    return ExerciseResponseDto.from(view);
  }
}
