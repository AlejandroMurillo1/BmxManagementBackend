import { Sha256InvitationTokenService } from './sha256-invitation-token.service';

describe('Sha256InvitationTokenService', () => {
  const service = new Sha256InvitationTokenService();

  it('[IAM-TOK-01] should generate 43-char base64url plain token and 64-char hex sha256 hash', () => {
    const { plain, hash } = service.generate();

    expect(plain).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('[IAM-TOK-02] should deterministically hash plain token equal to generate().hash', () => {
    const { plain, hash } = service.generate();

    expect(service.hash(plain)).toBe(hash);
    expect(service.hash(plain)).toBe(hash);
  });

  it('[IAM-TOK-03] should generate 1000 tokens without any collision', () => {
    const plains = new Set<string>();
    const hashes = new Set<string>();

    for (let i = 0; i < 1000; i += 1) {
      const { plain, hash } = service.generate();
      plains.add(plain);
      hashes.add(hash);
    }

    expect(plains.size).toBe(1000);
    expect(hashes.size).toBe(1000);
  });
});
