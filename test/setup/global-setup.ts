import './load-env';
import { createTestDataSource } from '../utils/test-data-source';

export default async function globalSetup(): Promise<void> {
  const dataSource = createTestDataSource();
  await dataSource.initialize();
  try {
    await dataSource.query(
      'DROP SCHEMA IF EXISTS physical, timetrials, training, equipment, iam CASCADE;',
    );
    await dataSource.query('DROP TABLE IF EXISTS public.typeorm_migrations;');
    await dataSource.runMigrations();
  } finally {
    await dataSource.destroy();
  }
}
