import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';
import type { PasswordHasher } from '../../application/ports/password-hasher.port';

const DUMMY_ARGON2ID_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

@Injectable()
export class Argon2PasswordHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> {
    return argon2.hash(plain, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  }

  async verify(hash: string | null, plain: string): Promise<boolean> {
    if (hash === null) {
      try {
        await argon2.verify(DUMMY_ARGON2ID_HASH, plain);
      } catch {
        // ignore dummy verification error
      }
      return false;
    }

    try {
      return await argon2.verify(hash, plain);
    } catch {
      return false;
    }
  }
}
