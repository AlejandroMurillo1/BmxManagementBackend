import { aUser } from '../../../testing/iam.fixtures';
import { UserOrmEntity } from '../entities/user.orm-entity';
import { UserMapper } from './user.mapper';

describe('UserMapper', () => {
  it('[IAM-MAP-01] should round-trip User <-> UserOrmEntity preserving all fields', () => {
    const domain = aUser();
    const orm = UserMapper.toOrm(domain);

    expect(orm).toBeInstanceOf(UserOrmEntity);
    expect(UserMapper.toDomain(orm).toSnapshot()).toEqual(domain.toSnapshot());
  });
});
