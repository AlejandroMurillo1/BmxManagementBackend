import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { OneRmRecord } from '../../../src/modules/physical/domain/entities/one-rm-record.entity';
import { MeasurementMethod } from '../../../src/modules/physical/domain/enums/measurement-method.enum';
import { TypeOrmOneRmRecordRepository } from '../../../src/modules/physical/infrastructure/persistence/repositories/typeorm-one-rm-record.repository';
import {
  SEEDED_EXERCISE_BACK_SQUAT_ID,
  SEEDED_EXERCISE_DEADLIFT_ID,
} from '../../../src/modules/physical/testing/physical.fixtures';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { FixedClock } from '../../../src/shared/testing/fixed-clock';
import { insertAthleteProfile, insertUser } from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmOneRmRecordRepository (Integration)', () => {
  let ds: DataSource;
  let repo: TypeOrmOneRmRecordRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    repo = new TypeOrmOneRmRecordRepository(new TransactionalEntityManager(ds));
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('[INT-PHR-04] should save, findById, listByAthlete with filters/pagination, and findLatestPerExercise returning the newest record per exercise', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });
    const otherUser = await insertUser(ds);
    const otherAthlete = await insertAthleteProfile(ds, { userId: otherUser.id });

    const r1OldSquat = OneRmRecord.recordStrengthTest(
      {
        athleteId: athlete.id,
        exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
        weightKg: 130,
        measurementMethod: MeasurementMethod.ESTIMATED,
        isVerified: false,
        recordedAt: '2026-01-10',
        recordedBy: user.id,
      },
      new FixedClock('2026-01-10T10:00:00.000Z'),
    );

    const r2SameDayEarlierSquat = OneRmRecord.recordStrengthTest(
      {
        athleteId: athlete.id,
        exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
        weightKg: 140,
        measurementMethod: MeasurementMethod.ENCODER,
        isVerified: false,
        recordedAt: '2026-02-15',
        recordedBy: user.id,
      },
      new FixedClock('2026-02-15T09:00:00.000Z'),
    );

    const r3SameDayLaterSquat = OneRmRecord.recordStrengthTest(
      {
        athleteId: athlete.id,
        exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
        weightKg: 145.5,
        measurementMethod: MeasurementMethod.ENCODER,
        isVerified: true,
        recordedAt: '2026-02-15',
        recordedBy: user.id,
        notes: 'Verificado por entrenador',
      },
      new FixedClock('2026-02-15T11:00:00.000Z'),
    );

    const r4Deadlift = OneRmRecord.recordStrengthTest(
      {
        athleteId: athlete.id,
        exerciseId: SEEDED_EXERCISE_DEADLIFT_ID,
        weightKg: 162.25,
        measurementMethod: MeasurementMethod.DIRECT_TEST,
        isVerified: true,
        recordedAt: '2026-03-01',
        recordedBy: user.id,
      },
      new FixedClock('2026-03-01T14:00:00.000Z'),
    );

    const otherAthleteRecord = OneRmRecord.recordStrengthTest(
      {
        athleteId: otherAthlete.id,
        exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
        weightKg: 180,
        measurementMethod: MeasurementMethod.DIRECT_TEST,
        isVerified: true,
        recordedAt: '2026-03-10',
        recordedBy: otherUser.id,
      },
      new FixedClock('2026-03-10T10:00:00.000Z'),
    );

    for (const rec of [
      r1OldSquat,
      r2SameDayEarlierSquat,
      r3SameDayLaterSquat,
      r4Deadlift,
      otherAthleteRecord,
    ]) {
      await repo.save(rec);
    }

    const found = await repo.findById(r3SameDayLaterSquat.id);
    expect(found?.toSnapshot()).toEqual(r3SameDayLaterSquat.toSnapshot());
    expect(typeof found?.weightKg).toBe('number');
    expect(await repo.findById(randomUUID())).toBeNull();

    // Unfiltered listByAthlete -> 4 items ordered by recorded_at DESC, created_at DESC
    const allForAthlete = await repo.listByAthlete(
      athlete.id,
      {},
      { limit: 10, offset: 0 },
    );
    expect(allForAthlete.total).toBe(4);
    expect(allForAthlete.items.map((r) => r.id)).toEqual([
      r4Deadlift.id,
      r3SameDayLaterSquat.id,
      r2SameDayEarlierSquat.id,
      r1OldSquat.id,
    ]);

    // Filtered by exerciseId + verifiedOnly + date window
    const filtered = await repo.listByAthlete(
      athlete.id,
      {
        exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
        from: '2026-02-01',
        to: '2026-02-28',
        verifiedOnly: true,
      },
      { limit: 10, offset: 0 },
    );
    expect(filtered.total).toBe(1);
    expect(filtered.items[0]?.id).toBe(r3SameDayLaterSquat.id);

    // INT-PHR-04: findLatestPerExercise -> 1 row per exercise (latest by recorded_at DESC, created_at DESC)
    const latestPerExercise = await repo.findLatestPerExercise(athlete.id);
    expect(latestPerExercise).toHaveLength(2);
    const byExercise = new Map(latestPerExercise.map((r) => [r.exerciseId, r]));
    expect(byExercise.get(SEEDED_EXERCISE_BACK_SQUAT_ID)?.id).toBe(
      r3SameDayLaterSquat.id,
    );
    expect(byExercise.get(SEEDED_EXERCISE_DEADLIFT_ID)?.id).toBe(r4Deadlift.id);
  });
});
