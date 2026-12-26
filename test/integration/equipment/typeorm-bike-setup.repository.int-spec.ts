import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { BikeSetup } from '../../../src/modules/equipment/domain/entities/bike-setup.entity';
import { WheelClass } from '../../../src/modules/equipment/domain/enums/wheel-class.enum';
import { TypeOrmBikeSetupRepository } from '../../../src/modules/equipment/infrastructure/persistence/repositories/typeorm-bike-setup.repository';
import { TypeOrmTireSpecRepository } from '../../../src/modules/equipment/infrastructure/persistence/repositories/typeorm-tire-spec.repository';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { TypeOrmUnitOfWork } from '../../../src/shared/infrastructure/typeorm/typeorm-unit-of-work';
import { FixedClock } from '../../../src/shared/testing/fixed-clock';
import { insertAthleteProfile, insertUser } from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmBikeSetupRepository (Integration)', () => {
  let ds: DataSource;
  let tem: TransactionalEntityManager;
  let uow: TypeOrmUnitOfWork;
  let bikeRepo: TypeOrmBikeSetupRepository;
  let tireRepo: TypeOrmTireSpecRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    tem = new TransactionalEntityManager(ds);
    uow = new TypeOrmUnitOfWork(ds, tem);
    bikeRepo = new TypeOrmBikeSetupRepository(tem);
    tireRepo = new TypeOrmTireSpecRepository(tem);
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('[INT-EQR-02] should save and findById preserving exact numeric decimals (172.5, 32.50, 8.25) and nullables', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });
    const rearTire = (await tireRepo.findById('10000000-0000-4000-8000-000000000006'))!;
    const clock = new FixedClock('2026-02-10T10:00:00.000Z');

    const bike = BikeSetup.create(
      {
        athleteId: athlete.id,
        name: 'Meybo Carbon',
        wheelClass: WheelClass.CLASS_20,
        frame: 'Meybo HSX',
        handlebarRiseIn: 8.25,
        crankLengthMm: 172.5,
        chainringTeeth: 44,
        rearCogTeeth: 16,
        defaultPsiFront: 32.5,
        defaultPsiRear: null,
      },
      rearTire,
      null,
      clock,
    );
    await bikeRepo.save(bike);

    const found = await bikeRepo.findById(bike.id);
    expect(found).not.toBeNull();
    expect(found?.crankLengthMm).toBe(172.5);
    expect(found?.handlebarRiseIn).toBe(8.25);
    expect(found?.defaultPsiFront).toBe(32.5);
    expect(found?.defaultPsiRear).toBeNull();
    expect(found?.frontTireId).toBeNull();
    expect(await bikeRepo.findById(randomUUID())).toBeNull();
  });

  it('[INT-EQR-03] should atomically switch primary bike via clearPrimaryForAthlete + save inside UnitOfWork.run', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });
    const rearTire = (await tireRepo.findById('10000000-0000-4000-8000-000000000006'))!;
    const clock = new FixedClock('2026-02-10T10:00:00.000Z');

    const bike1 = BikeSetup.create(
      {
        athleteId: athlete.id,
        name: 'Primary A',
        wheelClass: WheelClass.CLASS_20,
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
      },
      rearTire,
      null,
      clock,
    );
    bike1.markPrimary(clock);
    await bikeRepo.save(bike1);

    const bike2 = BikeSetup.create(
      {
        athleteId: athlete.id,
        name: 'Primary B',
        wheelClass: WheelClass.CLASS_20,
        crankLengthMm: 175,
        chainringTeeth: 43,
        rearCogTeeth: 16,
      },
      rearTire,
      null,
      clock,
    );
    bike2.markPrimary(clock);

    await uow.run(async () => {
      await bikeRepo.clearPrimaryForAthlete(athlete.id);
      await bikeRepo.save(bike2);
    });

    const primary = await bikeRepo.findPrimaryByAthlete(athlete.id);
    expect(primary?.id).toBe(bike2.id);
    expect((await bikeRepo.findById(bike1.id))?.isPrimary).toBe(false);
  });

  it('[INT-EQR-04] should enforce DB partial unique index 23505 on concurrent primary saves without clearing', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });
    const rearTire = (await tireRepo.findById('10000000-0000-4000-8000-000000000006'))!;
    const clock = new FixedClock('2026-02-10T10:00:00.000Z');

    const bikeA = BikeSetup.create(
      {
        athleteId: athlete.id,
        name: 'Concurrent A',
        wheelClass: WheelClass.CLASS_20,
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
      },
      rearTire,
      null,
      clock,
    );
    bikeA.markPrimary(clock);

    const bikeB = BikeSetup.create(
      {
        athleteId: athlete.id,
        name: 'Concurrent B',
        wheelClass: WheelClass.CLASS_20,
        crankLengthMm: 175,
        chainringTeeth: 43,
        rearCogTeeth: 16,
      },
      rearTire,
      null,
      clock,
    );
    bikeB.markPrimary(clock);

    const results = await Promise.allSettled([bikeRepo.save(bikeA), bikeRepo.save(bikeB)]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0]?.reason as { code?: string })?.code).toBe('23505');
  });

  it('[INT-EQR-05] should listByAthlete (primary first, createdAt DESC, with/without archived), findPrimaryByAthlete and countActiveByAthlete', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });
    const rearTire = (await tireRepo.findById('10000000-0000-4000-8000-000000000006'))!;

    const olderPrimary = BikeSetup.create(
      {
        athleteId: athlete.id,
        name: 'Older Primary',
        wheelClass: WheelClass.CLASS_20,
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
      },
      rearTire,
      null,
      new FixedClock('2026-02-01T10:00:00.000Z'),
    );
    olderPrimary.markPrimary(new FixedClock('2026-02-01T10:00:00.000Z'));

    const newerSpare = BikeSetup.create(
      {
        athleteId: athlete.id,
        name: 'Newer Spare',
        wheelClass: WheelClass.CLASS_20,
        crankLengthMm: 175,
        chainringTeeth: 43,
        rearCogTeeth: 16,
      },
      rearTire,
      null,
      new FixedClock('2026-02-05T10:00:00.000Z'),
    );

    const archivedBike = BikeSetup.create(
      {
        athleteId: athlete.id,
        name: 'Archived Bike',
        wheelClass: WheelClass.CLASS_20,
        crankLengthMm: 170,
        chainringTeeth: 42,
        rearCogTeeth: 16,
      },
      rearTire,
      null,
      new FixedClock('2026-01-15T10:00:00.000Z'),
    );
    archivedBike.archive(new FixedClock('2026-01-20T10:00:00.000Z'));

    await bikeRepo.save(olderPrimary);
    await bikeRepo.save(newerSpare);
    await bikeRepo.save(archivedBike);

    expect(await bikeRepo.countActiveByAthlete(athlete.id)).toBe(2);
    expect((await bikeRepo.findPrimaryByAthlete(athlete.id))?.id).toBe(olderPrimary.id);
    expect(await bikeRepo.findPrimaryByAthlete(randomUUID())).toBeNull();

    const activeList = await bikeRepo.listByAthlete(athlete.id, false);
    expect(activeList.map((b) => b.name)).toEqual(['Older Primary', 'Newer Spare']);

    const fullList = await bikeRepo.listByAthlete(athlete.id, true);
    expect(fullList.map((b) => b.name)).toEqual([
      'Older Primary',
      'Newer Spare',
      'Archived Bike',
    ]);
  });
});
