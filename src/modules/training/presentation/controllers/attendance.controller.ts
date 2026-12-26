import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Put,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { type AuthenticatedUser, CurrentUser } from '../../../iam';
import { AttendanceService } from '../../application/services/attendance.service';
import { AttendanceResponseDto } from '../dto/attendance.response.dto';
import { ConfirmAttendancesDto } from '../dto/confirm-attendances.dto';
import { ReportFatigueDto } from '../dto/report-fatigue.dto';
import { SubmitRsvpDto } from '../dto/rsvp.dto';

@ApiTags('Session Attendances')
@ApiBearerAuth()
@Controller('training/sessions/:sessionId/attendances')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Put()
  @ApiOperation({
    summary: 'Confirm batch roll-call attendances atomically (organization staff only)',
  })
  @ApiOkResponse({ type: [AttendanceResponseDto] })
  async confirmSessionAttendances(
    @CurrentUser() user: AuthenticatedUser,
    @Param('sessionId', new ParseUUIDPipe()) sessionId: string,
    @Body() dto: ConfirmAttendancesDto,
  ): Promise<AttendanceResponseDto[]> {
    const views = await this.attendanceService.confirmSessionAttendances(
      { userId: user.userId, athleteProfileId: user.athleteProfileId },
      sessionId,
      dto.items,
    );
    return views.map((view) => AttendanceResponseDto.from(view));
  }

  @Put('me/rsvp')
  @ApiOperation({
    summary:
      'Submit pre-session attendance intention (GOING or NOT_GOING) for the authenticated athlete',
  })
  @ApiOkResponse({ type: AttendanceResponseDto })
  async submitMyRsvp(
    @CurrentUser() user: AuthenticatedUser,
    @Param('sessionId', new ParseUUIDPipe()) sessionId: string,
    @Body() dto: SubmitRsvpDto,
  ): Promise<AttendanceResponseDto> {
    const view = await this.attendanceService.submitAthleteRsvp(
      { userId: user.userId, athleteProfileId: user.athleteProfileId },
      sessionId,
      dto.rsvpStatus,
    );
    return AttendanceResponseDto.from(view);
  }

  @Put('me/fatigue')
  @ApiOperation({
    summary:
      'Report post-session perceived exertion (RPE 1..10) and athlete notes, returning derived sRPE',
  })
  @ApiOkResponse({ type: AttendanceResponseDto })
  async reportMyFatigue(
    @CurrentUser() user: AuthenticatedUser,
    @Param('sessionId', new ParseUUIDPipe()) sessionId: string,
    @Body() dto: ReportFatigueDto,
  ): Promise<AttendanceResponseDto> {
    const view = await this.attendanceService.reportAthleteFatigue(
      { userId: user.userId, athleteProfileId: user.athleteProfileId },
      sessionId,
      dto,
    );
    return AttendanceResponseDto.from(view);
  }
}
