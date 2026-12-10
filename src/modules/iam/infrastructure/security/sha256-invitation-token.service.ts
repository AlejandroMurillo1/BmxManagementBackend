import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type {
  GeneratedInvitationToken,
  InvitationTokenService,
} from '../../application/ports/invitation-token.port';

@Injectable()
export class Sha256InvitationTokenService implements InvitationTokenService {
  generate(): GeneratedInvitationToken {
    const plain = randomBytes(32).toString('base64url');
    return {
      plain,
      hash: this.hash(plain),
    };
  }

  hash(plain: string): string {
    return createHash('sha256').update(plain, 'utf8').digest('hex');
  }
}
