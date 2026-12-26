import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { Gender } from '../enums/gender.enum';
import { AthleteProfile } from './athlete-profile.entity';

describe('AthleteProfile entity', () => {
  const userId = '550e8400-e29b-41d4-a716-446655440001';

  it('[IAM-ATH-01] should default optional fields to null when created with only userId', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const profile = AthleteProfile.create({ userId }, clock);

    expect(profile.userId).toBe(userId);
    expect(profile.birthDate).toBeNull();
    expect(profile.gender).toBeNull();
    expect(profile.category).toBeNull();
    expect(profile.createdAt).toEqual(clock.now());
    expect(profile.updatedAt).toEqual(clock.now());
  });

  it('[IAM-ATH-02] should persist birthDate, gender and trimmed category', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const profile = AthleteProfile.create(
      {
        userId,
        birthDate: '2008-05-20',
        gender: Gender.FEMALE,
        category: '  Junior Women  ',
      },
      clock,
    );

    expect(profile.birthDate).toBe('2008-05-20');
    expect(profile.gender).toBe(Gender.FEMALE);
    expect(profile.category).toBe('Junior Women');
  });

  it('[IAM-ATH-03] should accept birthDate equal to current clock date', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const profile = AthleteProfile.create({ userId, birthDate: '2026-01-15' }, clock);

    expect(profile.birthDate).toBe('2026-01-15');
  });

  it('[IAM-ATH-04] should reject future dates, dates before 1900-01-01, invalid calendar dates or non-ISO format with INVALID_BIRTH_DATE', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');

    for (const invalidDate of ['2026-01-16', '1899-12-31', '15-01-2010', '2025-02-30']) {
      expect(() => AthleteProfile.create({ userId, birthDate: invalidDate }, clock)).toThrow(
        expect.objectContaining({ code: 'INVALID_BIRTH_DATE' }),
      );
    }
  });

  it('[IAM-ATH-05] should normalize empty or whitespace-only category to null and reject >50 chars', () => {
    const clock = new FixedClock();
    const profile = AthleteProfile.create({ userId, category: '   ' }, clock);

    expect(profile.category).toBeNull();
    expect(() =>
      AthleteProfile.create({ userId, category: 'X'.repeat(51) }, clock),
    ).toThrow(expect.objectContaining({ code: 'INVALID_NAME' }));
  });

  it('[IAM-ATH-06] should apply partial updates leaving unspecified fields untouched and bump updatedAt', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const profile = AthleteProfile.create(
      {
        userId,
        birthDate: '2005-03-10',
        gender: Gender.MALE,
        category: 'Elite',
      },
      clock,
    );

    clock.advanceMs(5_000);
    profile.update({ gender: null }, clock);

    expect(profile.birthDate).toBe('2005-03-10');
    expect(profile.gender).toBeNull();
    expect(profile.category).toBe('Elite');
    expect(profile.updatedAt.toISOString()).toBe('2026-01-15T12:00:05.000Z');

    const restored = AthleteProfile.restore(profile.toSnapshot());
    expect(restored.toSnapshot()).toEqual(profile.toSnapshot());
  });
});
