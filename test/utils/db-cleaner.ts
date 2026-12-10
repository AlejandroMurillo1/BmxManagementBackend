import type { DataSource } from 'typeorm';

export async function cleanDatabase(dataSource: DataSource): Promise<void> {
  await dataSource.query('DELETE FROM iam.invitations;');
  await dataSource.query('DELETE FROM iam.organization_memberships;');
  await dataSource.query('DELETE FROM iam.organizations;');
  await dataSource.query('DELETE FROM iam.athlete_profiles;');
  await dataSource.query('DELETE FROM iam.users;');
}
