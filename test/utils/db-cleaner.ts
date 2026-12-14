import type { DataSource } from 'typeorm';

export async function cleanDatabase(dataSource: DataSource): Promise<void> {
  await dataSource.query('DELETE FROM training.session_attendances;');
  await dataSource.query('DELETE FROM training.training_sessions;');
  await dataSource.query('DELETE FROM training.training_cycles;');
  await dataSource.query('DELETE FROM equipment.bike_setups;');
  await dataSource.query('DELETE FROM equipment.tire_specs WHERE is_system_default = false;');
  await dataSource.query('DELETE FROM iam.invitations;');
  await dataSource.query('DELETE FROM iam.organization_memberships;');
  await dataSource.query('DELETE FROM iam.organizations;');
  await dataSource.query('DELETE FROM iam.athlete_profiles;');
  await dataSource.query('DELETE FROM iam.users;');
}
