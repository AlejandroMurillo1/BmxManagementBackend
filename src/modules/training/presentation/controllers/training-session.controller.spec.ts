import { Visibility } from '../../../../shared/domain/visibility.enum';
import type { AuthenticatedUser } from '../../../iam';
import type { TrainingSessionService } from '../../application/services/training-session.service';
import type { TrainingSessionDetailView } from '../../application/views/training-session.view';
import { ActualAttendanceStatus } from '../../domain/enums/actual-attendance-status.enum';
import { RsvpStatus } from '../../domain/enums/rsvp-status.enum';
import { SessionStatus } from '../../domain/enums/session-status.enum';
import { SessionType } from '../../domain/enums/session-type.enum';
import { TrainingSessionController } from './training-session.controller';

describe('TrainingSessionController', () => {
  const actor: AuthenticatedUser = {
    userId: '550e8400-e29b-41d4-a716-446655440001',
    email: 'coach@club.co',
    athleteProfileId: '550e8400-e29b-41d4-a716-446655440011',
  };

  const sampleDetail: TrainingSessionDetailView = {
    id: '550e8400-e29b-41d4-a716-446655440041',
    organizationId: '550e8400-e29b-41d4-a716-446655440021',
    cycleId: null,
    trackId: null,
    title: 'Partidor Club',
    sessionType: SessionType.GATE_START,
    scheduledAt: new Date('2026-03-15T15:00:00.000Z'),
    durationMinutes: 60,
    visibility: Visibility.ORGANIZATION,
    status: SessionStatus.SCHEDULED,
    planNotes: '8 salidas',
    coachSummary: null,
    createdBy: actor.userId,
    createdAt: new Date('2026-03-10T10:00:00.000Z'),
    updatedAt: new Date('2026-03-10T10:00:00.000Z'),
    attendances: [
      {
        id: '550e8400-e29b-41d4-a716-446655440051',
        sessionId: '550e8400-e29b-41d4-a716-446655440041',
        athleteId: '550e8400-e29b-41d4-a716-446655440011',
        rsvpStatus: RsvpStatus.GOING,
        rsvpAt: new Date('2026-03-11T08:00:00.000Z'),
        actualStatus: ActualAttendanceStatus.PRESENT,
        rpeFatigue: 7,
        athleteNotes: null,
        confirmedBy: actor.userId,
        srpe: 420,
        updatedAt: new Date('2026-03-15T16:30:00.000Z'),
      },
    ],
  };

  function setup() {
    const sessionService: jest.Mocked<
      Pick<
        TrainingSessionService,
        | 'createSession'
        | 'listSessions'
        | 'getSessionDetailById'
        | 'updateSession'
      >
    > = {
      createSession: jest.fn(),
      listSessions: jest.fn(),
      getSessionDetailById: jest.fn(),
      updateSession: jest.fn(),
    };
    const controller = new TrainingSessionController(
      sessionService as unknown as TrainingSessionService,
    );
    return { controller, sessionService };
  }

  it('should delegate createTrainingSession, listTrainingSessions, getTrainingSessionDetail and updateTrainingSession converting ISO dates', async () => {
    const { controller, sessionService } = setup();
    sessionService.createSession.mockResolvedValueOnce(sampleDetail);
    sessionService.listSessions.mockResolvedValueOnce({
      items: [sampleDetail],
      total: 1,
      limit: 20,
      offset: 0,
    });
    sessionService.getSessionDetailById.mockResolvedValueOnce(sampleDetail);
    sessionService.updateSession.mockResolvedValueOnce({
      ...sampleDetail,
      status: SessionStatus.IN_PROGRESS,
    });

    const created = await controller.createTrainingSession(actor, {
      organizationId: sampleDetail.organizationId,
      title: sampleDetail.title,
      sessionType: sampleDetail.sessionType,
      scheduledAt: '2026-03-15T15:00:00.000Z',
      durationMinutes: 60,
    });
    expect(sessionService.createSession).toHaveBeenCalledWith(
      { userId: actor.userId, athleteProfileId: actor.athleteProfileId },
      expect.objectContaining({
        scheduledAt: new Date('2026-03-15T15:00:00.000Z'),
      }),
    );
    expect(created.scheduledAt).toBe('2026-03-15T15:00:00.000Z');
    expect(created.attendances[0]?.srpe).toBe(420);

    const page = await controller.listTrainingSessions(actor, {
      organizationId: sampleDetail.organizationId ?? undefined,
      from: '2026-03-01T00:00:00.000Z',
      to: '2026-03-31T23:59:59.999Z',
      status: SessionStatus.SCHEDULED,
      limit: 20,
      offset: 0,
    });
    expect(sessionService.listSessions).toHaveBeenCalledWith(
      { userId: actor.userId, athleteProfileId: actor.athleteProfileId },
      {
        organizationId: sampleDetail.organizationId,
        from: new Date('2026-03-01T00:00:00.000Z'),
        to: new Date('2026-03-31T23:59:59.999Z'),
        status: SessionStatus.SCHEDULED,
        limit: 20,
        offset: 0,
      },
    );
    expect(page.total).toBe(1);

    // Also test listTrainingSessions without optional from/to
    sessionService.listSessions.mockResolvedValueOnce({
      items: [],
      total: 0,
      limit: 10,
      offset: 0,
    });
    await controller.listTrainingSessions(actor, { limit: 10, offset: 0 });
    expect(sessionService.listSessions).toHaveBeenLastCalledWith(
      { userId: actor.userId, athleteProfileId: actor.athleteProfileId },
      { limit: 10, offset: 0 },
    );

    const detail = await controller.getTrainingSessionDetail(actor, sampleDetail.id);
    expect(detail.id).toBe(sampleDetail.id);

    const updated = await controller.updateTrainingSession(actor, sampleDetail.id, {
      scheduledAt: '2026-03-15T16:00:00.000Z',
      status: SessionStatus.IN_PROGRESS,
    });
    expect(sessionService.updateSession).toHaveBeenCalledWith(
      { userId: actor.userId, athleteProfileId: actor.athleteProfileId },
      sampleDetail.id,
      {
        scheduledAt: new Date('2026-03-15T16:00:00.000Z'),
        status: SessionStatus.IN_PROGRESS,
      },
    );
    expect(updated.status).toBe(SessionStatus.IN_PROGRESS);
  });
});
