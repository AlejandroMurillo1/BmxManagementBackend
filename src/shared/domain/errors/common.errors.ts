import { ForbiddenError } from './domain-error';

export function athleteProfileRequired(): ForbiddenError {
  return new ForbiddenError(
    'ATHLETE_PROFILE_REQUIRED',
    'An athlete profile is required to perform this action',
  );
}
