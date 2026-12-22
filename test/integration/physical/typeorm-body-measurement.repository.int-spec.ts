import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { BodyMeasurement } from '../../../src/modules/physical/domain/entities/body-measurement.entity';
import { TypeOrmBodyMeasurementRepository } from '../../../src/modules/physical/infrastructure/persistence/repositories/typeorm-body-measurement.repository';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { FixedClock } from '../../../src/shared/testing/fixed-clock';
import { insertAthleteProfile, insertUser } from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmBodyMeasurementRepository (Integration)', () => {
  let ds: DataSource;
  let repo: TypeOrmBodyMeasurementRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    repo = new TypeOrmBodyMeasurementRepository(new TransactionalEntityManager(ds));
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('[INT-PHR-01] [INT-PHR-02] [INT-PHR-03] should save, findById, listByAthlete and findLatestOnOrBefore honoring recorded_at <= target and tie-breaking by created_at DESC', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });

    const jan10 = BodyMeasurement.recordMeasurement(
      {
        athleteId: athlete.id,
        weightKg: 69.5,
        heightCm: 176,
        bodyFatPct: 10.4,
        extraMetrics: { wingspanCm: 178 },
        recordedAt: '2026-01-10',
        recordedBy: user.id,
      },
      new FixedClock('2026-01-10T08:00:00.000Z'),
    );

    const jan15Morning = BodyMeasurement.recordMeasurement(
      {
        athleteId: athlete.id,
        weightKg: 70.1,
        recordedAt: '2026-01-15',
        recordedBy: user.id,
      },
      new FixedClock('2026-01-15T07:30:00.000Z'),
    );

    const jan15Evening = BodyMeasurement.recordMeasurement(
      {
        athleteId: athlete.id,
        weightKg: 70.4,
        recordedAt: '2026-01-15',
        recordedBy: user.id,
      },
      new FixedClock('2026-01-15T18:45:00.000Z'),
    );

    const jan20 = BodyMeasurement.recordMeasurement(
      {
        athleteId: athlete.id,
        weightKg: 71.0,
        recordedAt: '2026-01-20',
        recordedBy: user.id,
      },
      new FixedClock('2026-01-20T09:00:00.000Z'),
    );

    for (const m of [jan10, jan15Morning, jan15Evening, jan20]) {
      await repo.save(m);
    }

    const foundJan10 = await repo.findById(jan10.id);
    expect(foundJan10?.toSnapshot()).toEqual(jan10.toSnapshot());
    expect(typeof foundJan10?.weightKg).toBe('number');
    expect(await repo.findById(randomUUID())).toBeNull();

    // INT-PHR-01 & INT-PHR-02: query on '2026-01-15' ignores '2026-01-20' and picks jan15Evening (higher created_at)
    const latestOnJan15 = await repo.findLatestOnOrBefore(athlete.id, '2026-01-15');
    expect(latestOnJan15?.id).toBe(jan15Evening.id);
    expect(latestOnJan15?.weightKg).toBe(70.4);

    // Query between jan10 and jan15 -> returns jan10
    const latestOnJan12 = await repo.findLatestOnOrBefore(athlete.id, '2026-01-12');
    expect(latestOnJan12?.id).toBe(jan10.id);

    // INT-PHR-03: query before earliest measurement ('2026-01-05' < '2026-01-10') -> null
    expect(await repo.findLatestOnOrBefore(athlete.id, '2026-01-05')).toBeNull();

    // listByAthlete with date window & ordering recorded_at DESC, created_at DESC
    const unfiltered = await repo.listByAthlete(
      athlete.id,
      {},
      { limit: 10, offset: 0 },
    );
    expect(unfiltered.total).toBe(4);
    expect(unfiltered.items.map((m) => m.id)).toEqual([
      jan20.id,
      jan15Evening.id,
      jan15Morning.id,
      jan10.id,
    ]);

    const windowed = await repo.listByAthlete(
      athlete.id,
      { from: '2026-01-11', to: '2026-01-19' },
      { limit: 10, offset: 0 },
    );
    expect(windowed.total).toBe(2);
    expect(windowed.items.map((m) => m.id)).toEqual([
      jan15Evening.id,
      jan15Morning.id,
    ]);
  });
});
