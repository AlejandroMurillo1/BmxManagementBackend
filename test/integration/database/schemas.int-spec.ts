import type { DataSource } from 'typeorm';
import { createTestDataSource } from '../../utils/test-data-source';

describe('PostgreSQL Bounded Context Schemas (Integration)', () => {
  let dataSource: DataSource;

  beforeAll(async () => {
    dataSource = createTestDataSource();
    await dataSource.initialize();
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
  });

  it('[INT-DB-01] should create the 5 Bounded Context schemas in information_schema.schemata', async () => {
    const rows: Array<{ schema_name: string }> = await dataSource.query(
      `SELECT schema_name
       FROM information_schema.schemata
       WHERE schema_name IN ('iam', 'equipment', 'training', 'timetrials', 'physical')
       ORDER BY schema_name ASC;`,
    );

    expect(rows.map((r) => r.schema_name)).toEqual([
      'equipment',
      'iam',
      'physical',
      'timetrials',
      'training',
    ]);
  });

  it('[INT-DB-02] should record CreateSchemas1765000000000 in public.typeorm_migrations', async () => {
    const rows: Array<{ name: string }> = await dataSource.query(
      `SELECT name FROM public.typeorm_migrations WHERE name = 'CreateSchemas1765000000000';`,
    );

    expect(rows).toEqual([{ name: 'CreateSchemas1765000000000' }]);
  });
});
