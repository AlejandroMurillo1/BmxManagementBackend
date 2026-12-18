import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { TimeTrialBlock } from '../../../src/modules/timetrials/domain/entities/time-trial-block.entity';
import { TimingMethod } from '../../../src/modules/timetrials/domain/enums/timing-method.enum';
import { TrackCondition } from '../../../src/modules/timetrials/domain/enums/track-condition.enum';
import { WindCondition } from '../../../src/modules/timetrials/domain/enums/wind-condition.enum';
import { TypeOrmTimeTrialBlockRepository } from '../../../src/modules/timetrials/infrastructure/persistence/repositories/typeorm-time-trial-block.repository';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { FixedClock } from '../../../src/shared/testing/fixed-clock';
import {
  insertOrganization,
  insertTrainingSession,
  insertUser,
} from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmTimeTrialBlockRepository (Integration)', () => {
  let ds: DataSource;
  let repo: TypeOrmTimeTrialBlockRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    repo = new TypeOrmTimeTrialBlockRepository(new TransactionalEntityManager(ds));
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('should save, findById, findByIds (including empty) and listBySession in chronological order', async () => {
    const user = await insertUser(ds);
    const org = await insertOrganization(ds, { createdBy: user.id });
    const session = await insertTrainingSession(ds, {
      organizationId: org.id,
      createdBy: user.id,
    });

    const b1 = TimeTrialBlock.createForSession(
      {
        sessionId: session.id,
        testTypeId: '30000000-0000-4000-8000-000000000002',
        trackCondition: TrackCondition.DRY,
        windCondition: WindCondition.NONE,
        timingMethod: TimingMethod.PHOTOCELL,
        hasRivals: false,
        notes: 'Bloque 1',
        createdBy: user.id,
      },
      new FixedClock('2026-04-02T14:00:00.000Z'),
    );
    const b2 = TimeTrialBlock.createForSession(
      {
        sessionId: session.id,
        testTypeId: '30000000-0000-4000-8000-000000000001',
        trackCondition: TrackCondition.DRY,
        timingMethod: TimingMethod.TRANSPONDER,
        hasRivals: true,
        createdBy: user.id,
      },
      new FixedClock('2026-04-02T15:00:00.000Z'),
    );

    await repo.save(b1);
    await repo.save(b2);

    expect((await repo.findById(b1.id))?.toSnapshot()).toEqual(b1.toSnapshot());
    expect(await repo.findById(randomUUID())).toBeNull();
    expect(await repo.findByIds([])).toEqual([]);
    expect(await repo.findByIds([b1.id, randomUUID()])).toHaveLength(1);

    const bySession = await repo.listBySession(session.id);
    expect(bySession.map((b) => b.id)).toEqual([b1.id, b2.id]);
  });
});
