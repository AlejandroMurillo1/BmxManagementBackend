import { roundTo } from '../../../../shared/domain/rounding';
import { PhysicalErrors } from '../errors/physical.errors';

export class RelativeStrengthCalculatorService {
  computeRelativeStrength(
    oneRmWeightKg: number,
    bodyWeightKg: number | null,
  ): number | null {
    if (!Number.isFinite(oneRmWeightKg) || oneRmWeightKg <= 0) {
      throw PhysicalErrors.invalidWeight(
        'oneRmWeightKg',
        'oneRmWeightKg must be a positive finite number',
      );
    }

    if (bodyWeightKg === null) {
      return null;
    }

    if (!Number.isFinite(bodyWeightKg) || bodyWeightKg <= 0) {
      throw PhysicalErrors.invalidWeight(
        'bodyWeightKg',
        'bodyWeightKg must be a positive finite number',
      );
    }

    return roundTo(oneRmWeightKg / bodyWeightKg, 2);
  }
}
