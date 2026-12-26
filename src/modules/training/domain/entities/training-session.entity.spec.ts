import { Visibility } from '../../../../shared/domain/visibility.enum';
import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { SessionStatus } from '../enums/session-status.enum';
import { SessionType } from '../enums/session-type.enum';
import { TrainingSession } from './training-session.entity';

describe('TrainingSession entity', () => {
  const t0 = new FixedClock('2026-03-10T08:00:00.000Z');
  const t1 = new FixedClock('2026-03-10T10:00:00.000Z');
  const orgId = '550e8400-e29b-41d4-a716-446655440001';
  const cycleId = '550e8400-e29b-41d4-a716-446655440002';
  const trackId = '550e8400-e29b-41d4-a716-446655440003';
  const userId = '550e8400-e29b-41d4-a716-446655440004';
  const scheduledAt = new Date('2026-03-12T15:00:00.000Z');

  it('[TR-SES-01] should create organization session defaulting to ORGANIZATION visibility and SCHEDULED status', () => {
    const session = TrainingSession.createForOrganization(
      {
        organizationId: orgId,
        cycleId,
        trackId,
        title: '  Partidor y Primera Recta  ',
        sessionType: SessionType.GATE_START,
        scheduledAt,
        durationMinutes: 90,
        planNotes: '  6 bloques x 3 salidas  ',
        createdBy: userId,
      },
      t0,
    );

    expect(session.id).toBeDefined();
    expect(session.organizationId).toBe(orgId);
    expect(session.isAutonomous()).toBe(false);
    expect(session.cycleId).toBe(cycleId);
    expect(session.trackId).toBe(trackId);
    expect(session.title).toBe('Partidor y Primera Recta');
    expect(session.sessionType).toBe(SessionType.GATE_START);
    expect(session.scheduledAt.toISOString()).toBe('2026-03-12T15:00:00.000Z');
    expect(session.durationMinutes).toBe(90);
    expect(session.visibility).toBe(Visibility.ORGANIZATION);
    expect(session.status).toBe(SessionStatus.SCHEDULED);
    expect(session.planNotes).toBe('6 bloques x 3 salidas');
    expect(session.coachSummary).toBeNull();
    expect(session.createdBy).toBe(userId);
    expect(TrainingSession.restore(session.toSnapshot()).toSnapshot()).toEqual(
      session.toSnapshot(),
    );
  });

  it('[TR-SES-02] should create autonomous session with organizationId=null and visibility=PRIVATE', () => {
    const session = TrainingSession.createAutonomous(
      {
        title: 'Sprints Autónomos',
        sessionType: SessionType.SPRINTS,
        scheduledAt,
        durationMinutes: 45,
        planNotes: '   ',
        createdBy: userId,
      },
      t0,
    );

    expect(session.organizationId).toBeNull();
    expect(session.isAutonomous()).toBe(true);
    expect(session.visibility).toBe(Visibility.PRIVATE);
    expect(session.status).toBe(SessionStatus.SCHEDULED);
    expect(session.cycleId).toBeNull();
    expect(session.trackId).toBeNull();
    expect(session.planNotes).toBeNull();
  });

  it('[TR-SES-03] should allow all 5 valid status transitions and update updatedAt', () => {
    const validTransitions: Array<[SessionStatus, SessionStatus]> = [
      [SessionStatus.SCHEDULED, SessionStatus.IN_PROGRESS],
      [SessionStatus.SCHEDULED, SessionStatus.COMPLETED],
      [SessionStatus.SCHEDULED, SessionStatus.CANCELLED],
      [SessionStatus.IN_PROGRESS, SessionStatus.COMPLETED],
      [SessionStatus.IN_PROGRESS, SessionStatus.CANCELLED],
    ];

    for (const [initial, next] of validTransitions) {
      const session = TrainingSession.createForOrganization(
        {
          organizationId: orgId,
          title: 'Session',
          sessionType: SessionType.TRACK,
          scheduledAt,
          createdBy: userId,
        },
        t0,
      );
      if (initial === SessionStatus.IN_PROGRESS) {
        session.changeStatus(SessionStatus.IN_PROGRESS, t0);
      }

      session.changeStatus(next, t1);
      expect(session.status).toBe(next);
      expect(session.updatedAt.toISOString()).toBe('2026-03-10T10:00:00.000Z');
    }
  });

  it('[TR-SES-04] should reject terminal, backward or no-op status transitions with INVALID_STATUS_TRANSITION', () => {
    const invalidTransitions: Array<[SessionStatus, SessionStatus]> = [
      [SessionStatus.SCHEDULED, SessionStatus.SCHEDULED],
      [SessionStatus.IN_PROGRESS, SessionStatus.IN_PROGRESS],
      [SessionStatus.IN_PROGRESS, SessionStatus.SCHEDULED],
      [SessionStatus.COMPLETED, SessionStatus.SCHEDULED],
      [SessionStatus.COMPLETED, SessionStatus.IN_PROGRESS],
      [SessionStatus.COMPLETED, SessionStatus.COMPLETED],
      [SessionStatus.COMPLETED, SessionStatus.CANCELLED],
      [SessionStatus.CANCELLED, SessionStatus.SCHEDULED],
      [SessionStatus.CANCELLED, SessionStatus.IN_PROGRESS],
      [SessionStatus.CANCELLED, SessionStatus.COMPLETED],
      [SessionStatus.CANCELLED, SessionStatus.CANCELLED],
    ];

    for (const [current, next] of invalidTransitions) {
      const base = TrainingSession.createForOrganization(
        {
          organizationId: orgId,
          title: 'Session',
          sessionType: SessionType.TRACK,
          scheduledAt,
          createdBy: userId,
        },
        t0,
      );
      const restored = TrainingSession.restore({
        ...base.toSnapshot(),
        status: current,
      });

      expect(() => restored.changeStatus(next, t1)).toThrow(
        expect.objectContaining({ code: 'INVALID_STATUS_TRANSITION' }),
      );
    }
  });

  it('[TR-SES-05] should reject any update on a CANCELLED session with SESSION_NOT_EDITABLE', () => {
    const session = TrainingSession.createForOrganization(
      {
        organizationId: orgId,
        title: 'Session',
        sessionType: SessionType.TRACK,
        scheduledAt,
        createdBy: userId,
      },
      t0,
    );
    session.changeStatus(SessionStatus.CANCELLED, t0);

    expect(() => session.update({ title: 'Edited' }, t1)).toThrow(
      expect.objectContaining({ code: 'SESSION_NOT_EDITABLE' }),
    );
    expect(() => session.update({ coachSummary: 'Summary' }, t1)).toThrow(
      expect.objectContaining({ code: 'SESSION_NOT_EDITABLE' }),
    );
  });

  it('[TR-SES-06] [TR-SES-07] should allow updating ONLY coachSummary and durationMinutes on COMPLETED session and reject other fields', () => {
    const session = TrainingSession.createForOrganization(
      {
        organizationId: orgId,
        title: 'Session',
        sessionType: SessionType.TRACK,
        scheduledAt,
        durationMinutes: 60,
        createdBy: userId,
      },
      t0,
    );
    session.changeStatus(SessionStatus.COMPLETED, t0);

    session.update(
      {
        coachSummary: '  Excelente ejecución en partidor  ',
        durationMinutes: 75,
      },
      t1,
    );
    expect(session.coachSummary).toBe('Excelente ejecución en partidor');
    expect(session.durationMinutes).toBe(75);

    for (const forbiddenPatch of [
      { title: 'New Title' },
      { scheduledAt: new Date('2026-03-13T15:00:00.000Z') },
      { trackId },
      { cycleId },
      { planNotes: 'New Plan' },
      { visibility: Visibility.PRIVATE },
      { sessionType: SessionType.SPRINTS },
    ]) {
      expect(() => session.update(forbiddenPatch, t1)).toThrow(
        expect.objectContaining({ code: 'SESSION_NOT_EDITABLE' }),
      );
    }
  });

  it('[TR-SES-08] should reject invalid durationMinutes (0 / 601 / float), blank/overlong title, invalid scheduledAt or autonomous ORGANIZATION visibility', () => {
    const validOrgInput = {
      organizationId: orgId,
      title: 'Valid Session',
      sessionType: SessionType.TRACK,
      scheduledAt,
      durationMinutes: 60,
      createdBy: userId,
    };

    expect(() =>
      TrainingSession.createForOrganization({ ...validOrgInput, organizationId: ' ' }, t0),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_SESSION',
        details: { field: 'organizationId' },
      }),
    );

    expect(() =>
      TrainingSession.createForOrganization({ ...validOrgInput, createdBy: '' }, t0),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_SESSION',
        details: { field: 'createdBy' },
      }),
    );

    for (const badTitle of ['   ', 't'.repeat(151)]) {
      expect(() =>
        TrainingSession.createForOrganization({ ...validOrgInput, title: badTitle }, t0),
      ).toThrow(
        expect.objectContaining({
          code: 'INVALID_SESSION',
          details: { field: 'title' },
        }),
      );
    }

    for (const badDuration of [0, -10, 601, 45.5]) {
      expect(() =>
        TrainingSession.createForOrganization(
          { ...validOrgInput, durationMinutes: badDuration },
          t0,
        ),
      ).toThrow(
        expect.objectContaining({
          code: 'INVALID_SESSION',
          details: { field: 'durationMinutes' },
        }),
      );
    }

    expect(() =>
      TrainingSession.createForOrganization(
        { ...validOrgInput, scheduledAt: new Date('invalid') },
        t0,
      ),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_SESSION',
        details: { field: 'scheduledAt' },
      }),
    );

    const autonomous = TrainingSession.createAutonomous(
      {
        title: 'Autonomous',
        sessionType: SessionType.SPRINTS,
        scheduledAt,
        createdBy: userId,
      },
      t0,
    );

    expect(() =>
      autonomous.update({ visibility: Visibility.ORGANIZATION }, t1),
    ).toThrow(expect.objectContaining({ code: 'AUTONOMOUS_SESSION_MUST_BE_PRIVATE' }));

    expect(() =>
      TrainingSession.restore({
        ...autonomous.toSnapshot(),
        visibility: Visibility.ORGANIZATION,
      }),
    ).toThrow(expect.objectContaining({ code: 'AUTONOMOUS_SESSION_MUST_BE_PRIVATE' }));

    // Valid full update on SCHEDULED org session
    const orgSession = TrainingSession.createForOrganization(validOrgInput, t0);
    orgSession.update(
      {
        title: 'Updated Title',
        sessionType: SessionType.TIME_TRIAL,
        scheduledAt: new Date('2026-03-14T16:00:00.000Z'),
        durationMinutes: null,
        visibility: Visibility.PRIVATE,
        cycleId,
        trackId,
        planNotes: 'Updated notes',
        coachSummary: 'Pre-notes',
      },
      t1,
    );
    expect(orgSession.title).toBe('Updated Title');
    expect(orgSession.sessionType).toBe(SessionType.TIME_TRIAL);
    expect(orgSession.durationMinutes).toBeNull();
    expect(orgSession.visibility).toBe(Visibility.PRIVATE);
  });
});
