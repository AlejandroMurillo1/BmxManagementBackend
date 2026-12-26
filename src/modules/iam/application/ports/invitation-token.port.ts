export const INVITATION_TOKEN_SERVICE = Symbol('INVITATION_TOKEN_SERVICE');

export interface GeneratedInvitationToken {
  plain: string;
  hash: string;
}

export interface InvitationTokenService {
  generate(): GeneratedInvitationToken;
  hash(plain: string): string;
}
