import type { DataSource } from 'typeorm';
import { NumericTransformer } from '../../../src/shared/infrastructure/typeorm/numeric.transformer';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { TypeOrmUnitOfWork } from '../../../src/shared/infrastructure/typeorm/typeorm-unit-of-work';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmUnitOfWork against PostgreSQL (Integration)', () => {
  let dataSource: DataSource;
  let tem: TransactionalEntityManager;
  let uow: TypeOrmUnitOfWork;
  const numericTransformer = new NumericTransformer();

  beforeAll(async () => {
    dataSource = createTestDataSource();
    await dataSource.initialize();
    tem = new TransactionalEntityManager(dataSource);
    uow = new TypeOrmUnitOfWork(dataSource, tem);

    await dataSource.query(`
      CREATE TABLE IF NOT EXISTS public.__uow_probe (
        label varchar(32) PRIMARY KEY,
        amount numeric(7,2) NULL
      );
    `);
  });

  beforeEach(async () => {
    await dataSource.query('TRUNCATE TABLE public.__uow_probe;');
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.query('DROP TABLE IF EXISTS public.__uow_probe;');
      await dataSource.destroy();
    }
  });

  it('[INT-UOW-01] should persist committed rows and round-trip numeric values accurately', async () => {
    await uow.run(async () => {
      await tem
        .getManager()
        .query('INSERT INTO public.__uow_probe (label, amount) VALUES ($1, $2)', [
          'row-1',
          numericTransformer.to(1554.77),
        ]);
      await tem
        .getManager()
        .query('INSERT INTO public.__uow_probe (label, amount) VALUES ($1, $2)', [
          'row-null',
          numericTransformer.to(null),
        ]);
    });

    expect(tem.getContext()).toBeUndefined();
    const rows: Array<{ label: string; amount: string | null }> = await tem
      .getManager()
      .query('SELECT label, amount FROM public.__uow_probe ORDER BY label ASC');

    expect(rows).toHaveLength(2);
    expect(numericTransformer.from(rows[0]?.amount)).toBe(1554.77);
    expect(numericTransformer.from(rows[1]?.amount)).toBeNull();
    expect(() => numericTransformer.from('not-a-number')).toThrow(TypeError);
  });

  it('[INT-UOW-02] should rollback completely when work throws inside run()', async () => {
    await expect(
      uow.run(async () => {
        await tem
          .getManager()
          .query('INSERT INTO public.__uow_probe (label, amount) VALUES ($1, $2)', [
            'rolled-back',
            10,
          ]);
        throw new Error('abort transaction');
      }),
    ).rejects.toThrow('abort transaction');

    const rows = await dataSource.query('SELECT label FROM public.__uow_probe');
    expect(rows).toEqual([]);
  });

  it('[INT-UOW-03] should isolate nested failures via PostgreSQL SAVEPOINT while committing outer work', async () => {
    await uow.run(async () => {
      await tem
        .getManager()
        .query('INSERT INTO public.__uow_probe (label) VALUES ($1)', ['A']);

      // Nested savepoint 1 fails and is caught
      try {
        await uow.run(async () => {
          await tem
            .getManager()
            .query('INSERT INTO public.__uow_probe (label) VALUES ($1)', ['B']);
          throw new Error('savepoint failure');
        });
      } catch {
        // intentionally swallowed by caller (like batch sync item isolation)
      }

      // Nested savepoint 2 succeeds in the same outer transaction
      await uow.run(async () => {
        await tem
          .getManager()
          .query('INSERT INTO public.__uow_probe (label) VALUES ($1)', ['C']);
      });
    });

    const rows: Array<{ label: string }> = await dataSource.query(
      'SELECT label FROM public.__uow_probe ORDER BY label ASC',
    );
    expect(rows.map((r) => r.label)).toEqual(['A', 'C']);
  });

  it('[INT-UOW-04] should allow repositories using getManager() inside run() to read uncommitted writes of the same transaction', async () => {
    await uow.run(async () => {
      await tem
        .getManager()
        .query('INSERT INTO public.__uow_probe (label) VALUES ($1)', ['uncommitted-yet']);

      const insideTx = await tem
        .getManager()
        .query('SELECT label FROM public.__uow_probe WHERE label = $1', ['uncommitted-yet']);
      const outsideTx = await dataSource.query(
        'SELECT label FROM public.__uow_probe WHERE label = $1',
        ['uncommitted-yet'],
      );

      expect(insideTx).toEqual([{ label: 'uncommitted-yet' }]);
      expect(outsideTx).toEqual([]);
    });
  });
});
