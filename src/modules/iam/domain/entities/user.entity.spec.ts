import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { User } from './user.entity';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('User entity', () => {
  it('[IAM-USR-01] should create an active user with generated UUID and clock timestamps', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const user = User.create(
      {
        email: 'mariana@bmx.co',
        passwordHash: '$argon2id$v=19$hash',
        firstName: 'Mariana',
        lastName: 'Pajon',
      },
      clock,
    );

    expect(user.id).toMatch(UUID_REGEX);
    expect(user.email).toBe('mariana@bmx.co');
    expect(user.passwordHash).toBe('$argon2id$v=19$hash');
    expect(user.firstName).toBe('Mariana');
    expect(user.lastName).toBe('Pajon');
    expect(user.isActive).toBe(true);
    expect(user.createdAt).toEqual(clock.now());
    expect(user.updatedAt).toEqual(clock.now());
  });

  it('[IAM-USR-02] should trim and lowercase email on create', () => {
    const clock = new FixedClock();
    const user = User.create(
      {
        email: '  Rider@Mail.COM ',
        passwordHash: 'hash',
        firstName: 'Carlos',
        lastName: 'Ramirez',
      },
      clock,
    );

    expect(user.email).toBe('rider@mail.com');
  });

  it('[IAM-USR-03] should trim firstName and lastName and allow up to 100 characters', () => {
    const clock = new FixedClock();
    const maxName = 'A'.repeat(100);
    const user = User.create(
      {
        email: 'rider@bmx.co',
        passwordHash: 'hash',
        firstName: `  ${maxName}  `,
        lastName: '  Yepes ',
      },
      clock,
    );

    expect(user.firstName).toBe(maxName);
    expect(user.lastName).toBe('Yepes');
  });

  it('[IAM-USR-04] should reject blank or >100 char names with INVALID_NAME', () => {
    const clock = new FixedClock();

    expect(() =>
      User.create(
        { email: 'a@b.co', passwordHash: 'h', firstName: '   ', lastName: 'Pajon' },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_NAME' }));

    expect(() =>
      User.create(
        { email: 'a@b.co', passwordHash: 'h', firstName: 'A', lastName: 'B'.repeat(101) },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_NAME' }));
  });

  it('[IAM-USR-05] should reject malformed or >254 char emails with INVALID_EMAIL', () => {
    const clock = new FixedClock();

    expect(() =>
      User.create(
        { email: 'not-an-email', passwordHash: 'h', firstName: 'A', lastName: 'B' },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_EMAIL' }));

    expect(() =>
      User.create(
        {
          email: `${'a'.repeat(250)}@b.co`,
          passwordHash: 'h',
          firstName: 'A',
          lastName: 'B',
        },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_EMAIL' }));
  });

  it('[IAM-USR-06] should mark isActive=false and update updatedAt on deactivate()', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const user = User.create(
      { email: 'a@b.co', passwordHash: 'h', firstName: 'A', lastName: 'B' },
      clock,
    );

    clock.advanceMs(60_000);
    user.deactivate(clock);

    expect(user.isActive).toBe(false);
    expect(user.updatedAt.toISOString()).toBe('2026-01-15T12:01:00.000Z');
  });

  it('[IAM-USR-07] should restore from persistence snapshot without revalidating or mutating props', () => {
    const createdAt = new Date('2025-01-01T00:00:00.000Z');
    const updatedAt = new Date('2025-02-01T00:00:00.000Z');
    const snapshot = {
      id: '550e8400-e29b-41d4-a716-446655440000',
      email: 'restored@bmx.co',
      passwordHash: 'stored-hash',
      firstName: 'Mateo',
      lastName: 'Carmona',
      isActive: false,
      createdAt,
      updatedAt,
    };

    const user = User.restore(snapshot);
    expect(user.toSnapshot()).toEqual(snapshot);
  });
});
