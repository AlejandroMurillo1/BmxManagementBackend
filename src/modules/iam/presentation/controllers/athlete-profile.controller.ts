import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AthleteProfileService } from '../../application/services/athlete-profile.service';
import { CurrentUser } from '../decorators/current-user.decorator';
import { AthleteProfileResponseDto } from '../dto/athlete-profile.response.dto';
import { CreateAthleteProfileDto } from '../dto/create-athlete-profile.dto';
import { UpdateAthleteProfileDto } from '../dto/update-athlete-profile.dto';
import type { AuthenticatedUser } from '../types/authenticated-user';

@ApiTags('Athlete Profiles')
@ApiBearerAuth()
@Controller('athlete-profiles')
export class AthleteProfileController {
  constructor(private readonly athleteProfileService: AthleteProfileService) {}

  @Post('me')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create athlete profile for authenticated user' })
  @ApiCreatedResponse({ type: AthleteProfileResponseDto })
  async createMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAthleteProfileDto,
  ): Promise<AthleteProfileResponseDto> {
    const view = await this.athleteProfileService.createForUser(user.userId, dto);
    return AthleteProfileResponseDto.from(view);
  }

  @Get('me')
  @ApiOperation({ summary: 'Get authenticated user athlete profile' })
  @ApiOkResponse({ type: AthleteProfileResponseDto })
  async getMe(@CurrentUser() user: AuthenticatedUser): Promise<AthleteProfileResponseDto> {
    const view = await this.athleteProfileService.getByUserId(user.userId);
    return AthleteProfileResponseDto.from(view);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update authenticated user athlete profile' })
  @ApiOkResponse({ type: AthleteProfileResponseDto })
  async updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateAthleteProfileDto,
  ): Promise<AthleteProfileResponseDto> {
    const view = await this.athleteProfileService.updateForUser(user.userId, dto);
    return AthleteProfileResponseDto.from(view);
  }
}
