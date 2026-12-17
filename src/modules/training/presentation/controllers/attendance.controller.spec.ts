import type { AuthenticatedUser } from '../../../iam';
import type { AttendanceService } from '../../application/services/attendance.service';
import type { AttendanceView } from '../../application/views/attendance.view';
import { ActualAttendanceStatus } from '../../domain/enums/actual-attendance-status.enum';
import { RsvpStatus } from '../../domain/enums/rsvp-status.enum';
import { AttendanceController } from './attendance.controller';

describe('AttendanceController', () => {
  const actor: AuthenticatedUser = {
    userId: '550e8400-e29b-41d4-a716-446655440002',
    email: 'athlete@club.co',
    athleteProfileId: '550e8400-e29b-41d4-a716-446655440011',
  };

  const sessionId = '550e8400-e29b-41d4-a716-446655440041';

  const sampleView: AttendanceView = {
    id: '550e8400-e29b-41d4-a716-446655440051',
    sessionId,
    athleteId: '550e8400-e29b-41d4-a716-446655440011',
    rsvpStatus: RsvpStatus.GOING,
    rsvpAt: new Date('2026-03-11T08:00:00.000Z'),
    actualStatus: ActualAttendanceStatus.PRESENT,
    rpeFatigue: 7,
    athleteNotes: 'Piernas fuertes',
    confirmedBy: '550e8400-e29b-41d4-a716-446655440001',
    srpe: 420,
    updatedAt: new Date('2026-03-15T16:30:00.000Z'),
  };

  function setup() {
    const attendanceService: jest.Mocked<
      Pick<
        AttendanceService,
        | 'confirmSessionAttendances'
        | 'submitAthleteRsvp'
        | 'reportAthleteFatigue'
      >
    > = {
      confirmSessionAttendances: jest.fn(),
      submitAthleteRsvp: jest.fn(),
      reportAthleteFatigue: jest.fn(),
    };
    const controller = new AttendanceController(
      attendanceService as unknown as AttendanceService,
    );
    return { controller, attendanceService };
  }

  it('should delegate confirmSessionAttendances, submitMyRsvp and reportMyFatigue returning AttendanceResponseDto', async () => {
    const { controller, attendanceService } = setup();
    attendanceService.confirmSessionAttendances.mockResolvedValueOnce([sampleView]);
    attendanceService.submitAthleteRsvp.mockResolvedValueOnce({
      ...sampleView,
      rsvpAt: null,
    });
    attendanceService.reportAthleteFatigue.mockResolvedValueOnce(sampleView);

    const confirmed = await controller.confirmSessionAttendances(actor, sessionId, {
      items: [
        {
          athleteId: sampleView.athleteId,
          actualStatus: ActualAttendanceStatus.PRESENT,
        },
      ],
    });
    expect(attendanceService.confirmSessionAttendances).toHaveBeenCalledWith(
      { userId: actor.userId, athleteProfileId: actor.athleteProfileId },
      sessionId,
      [
        {
          athleteId: sampleView.athleteId,
          actualStatus: ActualAttendanceStatus.PRESENT,
        },
      ],
    );
    expect(confirmed).toHaveLength(1);
    expect(confirmed[0]?.rsvpAt).toBe('2026-03-11T08:00:00.000Z');

    const rsvpResult = await controller.submitMyRsvp(actor, sessionId, {
      rsvpStatus: RsvpStatus.GOING,
    });
    expect(attendanceService.submitAthleteRsvp).toHaveBeenCalledWith(
      { userId: actor.userId, athleteProfileId: actor.athleteProfileId },
      sessionId,
      RsvpStatus.GOING,
    );
    expect(rsvpResult.rsvpAt).toBeNull();

    const fatigueResult = await controller.reportMyFatigue(actor, sessionId, {
      rpeFatigue: 7,
      athleteNotes: 'Piernas fuertes',
    });
    expect(attendanceService.reportAthleteFatigue).toHaveBeenCalledWith(
      { userId: actor.userId, athleteProfileId: actor.athleteProfileId },
      sessionId,
      { rpeFatigue: 7, athleteNotes: 'Piernas fuertes' },
    );
    expect(fatigueResult.srpe).toBe(420);
  });
});
