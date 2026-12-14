import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { TypeOrmTireSpecRepository } from '../../../src/modules/equipment/infrastructure/persistence/repositories/typeorm-tire-spec.repository';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmTireSpecRepository (Integration)', () => {
  let ds: DataSource;
  let repo: TypeOrmTireSpecRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    repo = new TypeOrmTireSpecRepository(new TransactionalEntityManager(ds));
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('[INT-EQR-01] should list all 12 seeded tires ordered by brand, model, sizeLabel with numeric JS numbers, filter by sizeLabel, and resolve findById / findByIds', async () => {
    const all = await repo.list();
    expect(all).toHaveLength(12);
    expect(all[0]?.brand).toBe('Maxxis');
    expect(all[0]?.model).toBe('Torch');
    expect(all[0]?.sizeLabel).toBe('20 x 1.60');
    expect(typeof all[0]?.effectiveCircumferenceMm).toBe('number');
    expect(typeof all[0]?.effectiveDiameterIn).toBe('number');
    expect(all[4]?.brand).toBe('Tioga');
    expect(all[8]?.brand).toBe('Vee Tire');

    const only24 = await repo.list({ sizeLabel: '24 x 1.75' });
    expect(only24).toHaveLength(3);
    expect(only24.map((t) => t.brand)).toEqual(['Maxxis', 'Tioga', 'Vee Tire']);

    const emptyFilter = await repo.list({ sizeLabel: '20 x 2.125' });
    expect(emptyFilter).toEqual([]);

    const torch175 = await repo.findById('10000000-0000-4000-8000-000000000006');
    expect(torch175?.brand).toBe('Maxxis');
    expect(torch175?.effectiveCircumferenceMm).toBe(1554.77);
    expect(await repo.findById(randomUUID())).toBeNull();

    expect(await repo.findByIds([])).toEqual([]);
    const pair = await repo.findByIds([
      '10000000-0000-4000-8000-000000000006',
      '10000000-0000-4000-8000-000000000002',
    ]);
    expect(pair).toHaveLength(2);
    expect(pair.map((t) => t.brand)).toEqual(['Maxxis', 'Tioga']);
  });
});
