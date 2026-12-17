import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { SessionAttendance } from '../../../src/modules/training/domain/entities/session-attendance.entity';
import { ActualAttendanceStatus } from '../../../src/modules/training/domain/enums/actual-attendance-status.enum';
import { TypeOrmSessionAttendanceRepository } from '../../../src/modules/training/infrastructure/persistence/repositories/typeorm-session-attendance.repository';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { TypeOrmUnitOfWork } from '../../../src/shared/infrastructure/typeorm/typeorm-unit-of-work';
import { FixedClock } from '../../../src/shared/testing/fixed-clock';
import {
  insertAthleteProfile,
  insertOrganization,
  insertTrainingSession,
  insertUser,
} from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmSessionAttendanceRepository (Integration)', () => {
  let ds: DataSource;
  let tem: TransactionalEntityManager;
  let uow: TypeOrmUnitOfWork;
  let repo: TypeOrmSessionAttendanceRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    tem = new TransactionalEntityManager(ds);
    uow = new TypeOrmUnitOfWork(ds, tem);
    repo = new TypeOrmSessionAttendanceRepository(tem);
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('[INT-TRR-04] [INT-TRR-05] should save, saveMany atomically with rollback on failure, findBySessionAndAthlete and listBySession', async () => {
    const clock = new FixedClock('2026-03-10T10:00:00.000Z');
    const coach = await insertUser(ds);
    const org = await insertOrganization(ds, { createdBy: coach.id });
    const session = await insertTrainingSession(ds, {
      organizationId: org.id,
      createdBy: coach.id,
    });
    const ath1 = await insertAthleteProfile(ds, { userId: (await insertUser(ds)).id });
    const ath2 = await insertAthleteProfile(ds, { userId: (await insertUser(ds)).id });

    // INT-TRR-04: Rollback when UnitOfWork fails after saveMany
    await expect(
      uow.run(async () => {
        await repo.saveMany([
          SessionAttendance.createPending(session.id, ath1.id, clock),
          SessionAttendance.createPending(session.id, ath2.id, clock),
        ]);
        throw new Error('Simulated transaction failure');
      }),
    ).rejects.toThrow('Simulated transaction failure');

    expect(await repo.listBySession(session.id)).toHaveLength(0);

    // Empty saveMany no-op
    await repo.saveMany([]);
    expect(await repo.listBySession(session.id)).toHaveLength(0);

    // Successful saveMany + single save update
    const row1 = SessionAttendance.createPending(session.id, ath1.id, clock);
    const row2 = SessionAttendance.createPending(session.id, ath2.id, clock);
    await repo.saveMany([row1, row2]);

    row1.confirmActualAttendance(ActualAttendanceStatus.PRESENT, coach.id, clock);
    row1.recordPerceivedFatigue(7, 'Fuerte', clock);
    await repo.save(row1);

    // INT-TRR-05: findBySessionAndAthlete & listBySession
    const found1 = await repo.findBySessionAndAthlete(session.id, ath1.id);
    expect(found1?.actualStatus).toBe(ActualAttendanceStatus.PRESENT);
    expect(found1?.rpeFatigue).toBe(7);
    expect(found1?.athleteNotes).toBe('Fuerte');
    expect(await repo.findBySessionAndAthlete(session.id, randomUUID())).toBeNull();

    const all = await repo.listBySession(session.id);
    expect(all).toHaveLength(2);
  });
});
