import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { TrainingCycle } from '../../../src/modules/training/domain/entities/training-cycle.entity';
import { TypeOrmTrainingCycleRepository } from '../../../src/modules/training/infrastructure/persistence/repositories/typeorm-training-cycle.repository';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { FixedClock } from '../../../src/shared/testing/fixed-clock';
import { insertOrganization, insertUser } from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmTrainingCycleRepository (Integration)', () => {
  let ds: DataSource;
  let repo: TypeOrmTrainingCycleRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    repo = new TypeOrmTrainingCycleRepository(new TransactionalEntityManager(ds));
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('[INT-TRR-00] should save, findById, listByOrganization (startDate DESC) and listPersonal excluding org cycles', async () => {
    const clock = new FixedClock('2026-03-01T10:00:00.000Z');
    const user = await insertUser(ds);
    const otherUser = await insertUser(ds);
    const org = await insertOrganization(ds, { createdBy: user.id });

    const orgCycleEarly = TrainingCycle.create(
      {
        organizationId: org.id,
        name: 'Pretemporada',
        startDate: '2026-01-01',
        endDate: '2026-02-28',
        createdBy: user.id,
      },
      clock,
    );
    const orgCycleLate = TrainingCycle.create(
      {
        organizationId: org.id,
        name: 'Competitivo',
        startDate: '2026-03-01',
        endDate: '2026-06-30',
        createdBy: user.id,
      },
      clock,
    );
    const personalCycle = TrainingCycle.create(
      {
        organizationId: null,
        name: 'Fuerza Personal',
        startDate: '2026-03-01',
        endDate: '2026-04-30',
        createdBy: user.id,
      },
      clock,
    );
    const otherPersonal = TrainingCycle.create(
      {
        organizationId: null,
        name: 'Otro Personal',
        startDate: '2026-03-01',
        endDate: '2026-04-30',
        createdBy: otherUser.id,
      },
      clock,
    );

    await repo.save(orgCycleEarly);
    await repo.save(orgCycleLate);
    await repo.save(personalCycle);
    await repo.save(otherPersonal);

    expect((await repo.findById(orgCycleLate.id))?.name).toBe('Competitivo');
    expect(await repo.findById(randomUUID())).toBeNull();

    const orgCycles = await repo.listByOrganization(org.id);
    expect(orgCycles.map((c: TrainingCycle) => c.name)).toEqual([
      'Competitivo',
      'Pretemporada',
    ]);

    const myPersonal = await repo.listPersonal(user.id);
    expect(myPersonal.map((c: TrainingCycle) => c.name)).toEqual(['Fuerza Personal']);
  });
});
