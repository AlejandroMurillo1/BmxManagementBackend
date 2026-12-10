import type { User } from '../entities/user.entity';

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

export interface UserAuthContextRow {
  userId: string;
  email: string;
  isActive: boolean;
  athleteProfileId: string | null;
}

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  existsByEmail(email: string): Promise<boolean>;
  findAuthContext(userId: string): Promise<UserAuthContextRow | null>;
  save(user: User): Promise<void>;
}
