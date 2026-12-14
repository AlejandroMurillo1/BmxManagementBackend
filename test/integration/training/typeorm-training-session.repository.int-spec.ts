import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { TrainingSession } from '../../../src/modules/training/domain/entities/training-session.entity';
import { SessionStatus } from '../../../src/modules/training/domain/enums/session-status.enum';
import { SessionType } from '../../../src/modules/training/domain/enums/session-type.enum';
import { TypeOrmTrainingSessionRepository } from '../../../src/modules/training/infrastructure/persistence/repositories/typeorm-training-session.repository';
import { Visibility } from '../../../src/shared/domain/visibility.enum';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { FixedClock } from '../../../src/shared/testing/fixed-clock';
import {
  insertAthleteProfile,
  insertOrganization,
  insertSessionAttendance,
  insertUser,
} from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmTrainingSessionRepository (Integration)', () => {
  let ds: DataSource;
  let repo: TypeOrmTrainingSessionRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    repo = new TypeOrmTrainingSessionRepository(new TransactionalEntityManager(ds));
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('[INT-TRR-01] [INT-TRR-02] should listForOrganization with filters, pagination, scheduled_at DESC order, and enforce PRIVATE visibility rules for non-staff viewers', async () => {
    const clock = new FixedClock('2026-03-01T10:00:00.000Z');
    const coachUser = await insertUser(ds);
    const athleteUser = await insertUser(ds);
    const athleteProfile = await insertAthleteProfile(ds, { userId: athleteUser.id });
    const org = await insertOrganization(ds, { createdBy: coachUser.id });

    const s1 = TrainingSession.createForOrganization(
      {
        organizationId: org.id,
        title: 'Org Session Early',
        sessionType: SessionType.TRACK,
        scheduledAt: new Date('2026-03-10T15:00:00.000Z'),
        visibility: Visibility.ORGANIZATION,
        createdBy: coachUser.id,
      },
      clock,
    );
    const s2PrivateIncluded = TrainingSession.createForOrganization(
      {
        organizationId: org.id,
        title: 'Private Invited',
        sessionType: SessionType.GATE_START,
        scheduledAt: new Date('2026-03-15T15:00:00.000Z'),
        visibility: Visibility.PRIVATE,
        createdBy: coachUser.id,
      },
      clock,
    );
    const s3PrivateExcluded = TrainingSession.createForOrganization(
      {
        organizationId: org.id,
        title: 'Private Uninvited',
        sessionType: SessionType.SPRINTS,
        scheduledAt: new Date('2026-03-20T15:00:00.000Z'),
        visibility: Visibility.PRIVATE,
        createdBy: coachUser.id,
      },
      clock,
    );
    s3PrivateExcluded.changeStatus(SessionStatus.COMPLETED, clock);

    await repo.save(s1);
    await repo.save(s2PrivateIncluded);
    await repo.save(s3PrivateExcluded);

    await insertSessionAttendance(ds, {
      sessionId: s2PrivateIncluded.id,
      athleteId: athleteProfile.id,
    });

    // Staff sees all 3 ordered scheduledAt DESC
    const staffPage1 = await repo.listForOrganization(
      org.id,
      {},
      { limit: 2, offset: 0 },
      { isStaff: true, athleteProfileId: null },
    );
    expect(staffPage1.total).toBe(3);
    expect(staffPage1.items.map((s: TrainingSession) => s.title)).toEqual([
      'Private Uninvited',
      'Private Invited',
    ]);

    // Filter by date range and status
    const filtered = await repo.listForOrganization(
      org.id,
      {
        from: new Date('2026-03-12T00:00:00.000Z'),
        to: new Date('2026-03-25T00:00:00.000Z'),
        status: SessionStatus.COMPLETED,
      },
      { limit: 10, offset: 0 },
      { isStaff: true, athleteProfileId: null },
    );
    expect(filtered.total).toBe(1);
    expect(filtered.items[0]?.id).toBe(s3PrivateExcluded.id);

    // INT-TRR-02: Non-staff athlete sees ORGANIZATION + PRIVATE with attendance, excludes PRIVATE without attendance
    const athleteView = await repo.listForOrganization(
      org.id,
      {},
      { limit: 10, offset: 0 },
      { isStaff: false, athleteProfileId: athleteProfile.id },
    );
    expect(athleteView.total).toBe(2);
    expect(athleteView.items.map((s: TrainingSession) => s.title)).toEqual([
      'Private Invited',
      'Org Session Early',
    ]);

    // Non-staff viewer without athleteProfileId sees only ORGANIZATION
    const nonAthleteMemberView = await repo.listForOrganization(
      org.id,
      {},
      { limit: 10, offset: 0 },
      { isStaff: false, athleteProfileId: null },
    );
    expect(nonAthleteMemberView.total).toBe(1);
    expect(nonAthleteMemberView.items[0]?.id).toBe(s1.id);
  });

  it('[INT-TRR-03] [INT-TRR-06] should listForUser (autonomous + org with attendance without duplicates) and resolve findById / findByIds', async () => {
    const clock = new FixedClock('2026-03-01T10:00:00.000Z');
    const riderUser = await insertUser(ds);
    const riderProfile = await insertAthleteProfile(ds, { userId: riderUser.id });
    const otherUser = await insertUser(ds);
    const org = await insertOrganization(ds, { createdBy: otherUser.id });

    const autoMine = TrainingSession.createAutonomous(
      {
        title: 'My Autonomous',
        sessionType: SessionType.SPRINTS,
        scheduledAt: new Date('2026-03-18T12:00:00.000Z'),
        createdBy: riderUser.id,
      },
      clock,
    );
    const autoOther = TrainingSession.createAutonomous(
      {
        title: 'Other Autonomous',
        sessionType: SessionType.SPRINTS,
        scheduledAt: new Date('2026-03-19T12:00:00.000Z'),
        createdBy: otherUser.id,
      },
      clock,
    );
    const orgWithMyAttendance = TrainingSession.createForOrganization(
      {
        organizationId: org.id,
        title: 'Club Session With Me',
        sessionType: SessionType.TRACK,
        scheduledAt: new Date('2026-03-12T12:00:00.000Z'),
        createdBy: otherUser.id,
      },
      clock,
    );

    await repo.save(autoMine);
    await repo.save(autoOther);
    await repo.save(orgWithMyAttendance);

    // Even if autonomous also has an attendance row, it must NOT duplicate!
    await insertSessionAttendance(ds, {
      sessionId: autoMine.id,
      athleteId: riderProfile.id,
      rsvpStatus: 'GOING',
      rsvpAt: clock.now(),
      actualStatus: 'PRESENT',
      confirmedBy: riderUser.id,
    });
    await insertSessionAttendance(ds, {
      sessionId: orgWithMyAttendance.id,
      athleteId: riderProfile.id,
    });

    const userList = await repo.listForUser(
      riderUser.id,
      riderProfile.id,
      {
        from: new Date('2026-03-01T00:00:00.000Z'),
        to: new Date('2026-03-31T23:59:59.000Z'),
        status: SessionStatus.SCHEDULED,
      },
      { limit: 10, offset: 0 },
    );
    expect(userList.total).toBe(2);
    expect(userList.items.map((s: TrainingSession) => s.title)).toEqual([
      'My Autonomous',
      'Club Session With Me',
    ]);

    const withoutProfile = await repo.listForUser(
      riderUser.id,
      null,
      {},
      { limit: 10, offset: 0 },
    );
    expect(withoutProfile.total).toBe(1);
    expect(withoutProfile.items[0]?.id).toBe(autoMine.id);

    // INT-TRR-06: findById & findByIds
    expect((await repo.findById(autoMine.id))?.title).toBe('My Autonomous');
    expect(await repo.findById(randomUUID())).toBeNull();
    expect(await repo.findByIds([])).toEqual([]);

    const batch = await repo.findByIds([
      autoMine.id,
      randomUUID(),
      orgWithMyAttendance.id,
    ]);
    expect(batch).toHaveLength(2);
  });
});
