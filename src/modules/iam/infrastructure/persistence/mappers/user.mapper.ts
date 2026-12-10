import { User } from '../../../domain/entities/user.entity';
import { UserOrmEntity } from '../entities/user.orm-entity';

export class UserMapper {
  static toDomain(orm: UserOrmEntity): User {
    return User.restore({
      id: orm.id,
      email: orm.email,
      passwordHash: orm.passwordHash,
      firstName: orm.firstName,
      lastName: orm.lastName,
      isActive: orm.isActive,
      createdAt: orm.createdAt,
      updatedAt: orm.updatedAt,
    });
  }

  static toOrm(domain: User): UserOrmEntity {
    const snap = domain.toSnapshot();
    const orm = new UserOrmEntity();
    orm.id = snap.id;
    orm.email = snap.email;
    orm.passwordHash = snap.passwordHash;
    orm.firstName = snap.firstName;
    orm.lastName = snap.lastName;
    orm.isActive = snap.isActive;
    orm.createdAt = snap.createdAt;
    orm.updatedAt = snap.updatedAt;
    return orm;
  }
}
