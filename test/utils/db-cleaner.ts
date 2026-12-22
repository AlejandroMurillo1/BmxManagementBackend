import type { DataSource } from 'typeorm';

export async function cleanDatabase(dataSource: DataSource): Promise<void> {
  // TRUNCATE avoids firing FOR EACH ROW delete triggers (trg_tt_rounds_immutability)
  await dataSource.query(
    'TRUNCATE TABLE timetrials.time_trial_rounds, timetrials.time_trial_blocks;',
  );
  await dataSource.query(
    'DELETE FROM timetrials.test_types WHERE is_system_default = false;',
  );
  await dataSource.query('DELETE FROM physical.body_measurements;');
  await dataSource.query('DELETE FROM physical.one_rm_records;');
  await dataSource.query(
    'DELETE FROM physical.exercises WHERE is_system_default = false;',
  );
  await dataSource.query('DELETE FROM training.session_attendances;');
  await dataSource.query('DELETE FROM training.training_sessions;');
  await dataSource.query('DELETE FROM training.training_cycles;');
  await dataSource.query('DELETE FROM timetrials.tracks WHERE is_verified = false;');
  await dataSource.query('DELETE FROM equipment.bike_setups;');
  await dataSource.query(
    'DELETE FROM equipment.tire_specs WHERE is_system_default = false;',
  );
  await dataSource.query('DELETE FROM iam.invitations;');
  await dataSource.query('DELETE FROM iam.organization_memberships;');
  await dataSource.query('DELETE FROM iam.organizations;');
  await dataSource.query('DELETE FROM iam.athlete_profiles;');
  await dataSource.query('DELETE FROM iam.users;');
}
