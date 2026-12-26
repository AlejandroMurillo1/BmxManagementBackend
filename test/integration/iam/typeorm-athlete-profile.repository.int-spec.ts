import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { AthleteProfile } from '../../../src/modules/iam/domain/entities/athlete-profile.entity';
import { Gender } from '../../../src/modules/iam/domain/enums/gender.enum';
import { TypeOrmAthleteProfileRepository } from '../../../src/modules/iam/infrastructure/persistence/repositories/typeorm-athlete-profile.repository';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { FixedClock } from '../../../src/shared/testing/fixed-clock';
import { insertUser } from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmAthleteProfileRepository (Integration)', () => {
  let ds: DataSource;
  let repo: TypeOrmAthleteProfileRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    repo = new TypeOrmAthleteProfileRepository(new TransactionalEntityManager(ds));
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('[INT-IAMR-03] should save, findById, findByUserId and findByIds (joining user names) and handle empty ids', async () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const u1 = await insertUser(ds, { firstName: 'Mariana', lastName: 'Pajon' });
    const u2 = await insertUser(ds, { firstName: 'Carlos', lastName: 'Ramirez' });

    const p1 = AthleteProfile.create(
      { userId: u1.id, birthDate: '1991-10-10', gender: Gender.FEMALE, category: 'Elite' },
      clock,
    );
    const p2 = AthleteProfile.create({ userId: u2.id }, clock);

    await repo.save(p1);
    await repo.save(p2);

    expect((await repo.findById(p1.id))?.toSnapshot()).toEqual(p1.toSnapshot());
    expect((await repo.findByUserId(u1.id))?.id).toBe(p1.id);
    expect(await repo.findById(randomUUID())).toBeNull();
    expect(await repo.findByUserId(randomUUID())).toBeNull();
    expect(await repo.findByIds([])).toEqual([]);

    const summaries = await repo.findByIds([p1.id, p2.id]);
    expect(summaries).toHaveLength(2);
    expect(summaries).toEqual(
      expect.arrayContaining([
        {
          id: p1.id,
          userId: u1.id,
          firstName: 'Mariana',
          lastName: 'Pajon',
          birthDate: '1991-10-10',
          gender: Gender.FEMALE,
          category: 'Elite',
        },
        {
          id: p2.id,
          userId: u2.id,
          firstName: 'Carlos',
          lastName: 'Ramirez',
          birthDate: null,
          gender: null,
          category: null,
        },
      ]),
    );
  });
});
