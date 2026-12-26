import { anAthleteProfile } from '../../../testing/iam.fixtures';
import { AthleteProfileOrmEntity } from '../entities/athlete-profile.orm-entity';
import { AthleteProfileMapper } from './athlete-profile.mapper';

describe('AthleteProfileMapper', () => {
  it('[IAM-MAP-01] should round-trip AthleteProfile <-> AthleteProfileOrmEntity', () => {
    const domain = anAthleteProfile();
    const orm = AthleteProfileMapper.toOrm(domain);

    expect(orm).toBeInstanceOf(AthleteProfileOrmEntity);
    expect(AthleteProfileMapper.toDomain(orm).toSnapshot()).toEqual(domain.toSnapshot());
  });

  it('[IAM-MAP-02] should preserve null optional fields without turning them into undefined', () => {
    const domain = anAthleteProfile({ birthDate: null, gender: null, category: null });
    const restored = AthleteProfileMapper.toDomain(AthleteProfileMapper.toOrm(domain));

    expect(restored.birthDate).toBeNull();
    expect(restored.gender).toBeNull();
    expect(restored.category).toBeNull();
  });

  it('[IAM-MAP-03] should preserve YYYY-MM-DD birth_date string returned by pg driver', () => {
    const orm = AthleteProfileMapper.toOrm(anAthleteProfile({ birthDate: '2010-05-01' }));
    const restored = AthleteProfileMapper.toDomain(orm);

    expect(restored.birthDate).toBe('2010-05-01');
  });
});
