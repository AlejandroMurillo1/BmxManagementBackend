import { TrainingErrors } from '../errors/training.errors';

const MIN_RPE = 1;
const MAX_RPE = 10;

export class TrainingLoadCalculatorService {
  computeSrpe(rpeFatigue: number | null, durationMinutes: number | null): number | null {
    if (rpeFatigue !== null) {
      if (
        !Number.isFinite(rpeFatigue) ||
        !Number.isInteger(rpeFatigue) ||
        rpeFatigue < MIN_RPE ||
        rpeFatigue > MAX_RPE
      ) {
        throw TrainingErrors.invalidRpe();
      }
    }

    if (durationMinutes !== null) {
      if (
        !Number.isFinite(durationMinutes) ||
        !Number.isInteger(durationMinutes) ||
        durationMinutes <= 0
      ) {
        throw TrainingErrors.invalidDuration();
      }
    }

    if (rpeFatigue === null || durationMinutes === null) {
      return null;
    }

    return rpeFatigue * durationMinutes;
  }
}
