import { Inject, Injectable } from '@nestjs/common';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../../domain/repositories/user.repository.interface';
import type { AuthContext, UserSummary } from '../iam.facade.types';

@Injectable()
export class UserService {
  constructor(@Inject(USER_REPOSITORY) private readonly userRepo: UserRepository) {}

  async getAuthContext(userId: string): Promise<AuthContext | null> {
    return this.userRepo.findAuthContext(userId);
  }

  async getUserSummary(userId: string): Promise<UserSummary | null> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      return null;
    }
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isActive: user.isActive,
    };
  }
}
