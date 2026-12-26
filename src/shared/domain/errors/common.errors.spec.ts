import { athleteProfileRequired } from './common.errors';
import { ForbiddenError } from './domain-error';

describe('common.errors', () => {
  it('[IAM-ERR-02] should return ForbiddenError with code ATHLETE_PROFILE_REQUIRED', () => {
    const err = athleteProfileRequired();

    expect(err).toBeInstanceOf(ForbiddenError);
    expect(err.code).toBe('ATHLETE_PROFILE_REQUIRED');
  });
});
