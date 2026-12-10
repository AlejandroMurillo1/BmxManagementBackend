import argon2 from 'argon2';
import { Argon2PasswordHasher } from './argon2-password-hasher';

describe('Argon2PasswordHasher', () => {
  const hasher = new Argon2PasswordHasher();

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('[IAM-HASH-01] should hash plain password with argon2id prefix', async () => {
    const hash = await hasher.hash('Secr3tPass!');

    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(hash).not.toBe('Secr3tPass!');
  });

  it('[IAM-HASH-02] should produce distinct salted hashes for identical plain passwords', async () => {
    const first = await hasher.hash('Secr3tPass!');
    const second = await hasher.hash('Secr3tPass!');

    expect(first).not.toBe(second);
  });

  it('[IAM-HASH-03] should return true when verifying matching password', async () => {
    const hash = await hasher.hash('Secr3tPass!');

    await expect(hasher.verify(hash, 'Secr3tPass!')).resolves.toBe(true);
  });

  it('[IAM-HASH-04] should return false when verifying mismatched password', async () => {
    const hash = await hasher.hash('Secr3tPass!');

    await expect(hasher.verify(hash, 'WrongPass1!')).resolves.toBe(false);
  });

  it('[IAM-HASH-05] should return false without throwing on malformed hash string', async () => {
    await expect(hasher.verify('no-es-hash', 'Secr3tPass!')).resolves.toBe(false);
  });

  it('[IAM-HASH-06] should verify against precomputed dummy hash when hash is null (anti-timing)', async () => {
    const verifySpy = jest.spyOn(argon2, 'verify');

    await expect(hasher.verify(null, 'AnyPassword1!')).resolves.toBe(false);
    expect(verifySpy).toHaveBeenCalledTimes(1);
  });
});
