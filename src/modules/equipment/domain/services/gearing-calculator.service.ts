import { roundTo } from '../../../../shared/domain/rounding';
import { EquipmentErrors } from '../errors/equipment.errors';
import type { ComputedGearing, GearingInput } from '../value-objects/bike-snapshot';

const MM_PER_METER = 1000;
const MM_PER_INCH = 25.4;
const GEARING_DECIMALS = 2;

export class GearingCalculatorService {
  compute(input: GearingInput): ComputedGearing {
    this.validatePositiveInteger('chainringTeeth', input.chainringTeeth);
    this.validatePositiveInteger('rearCogTeeth', input.rearCogTeeth);
    this.validatePositiveNumber('rearTireCircumferenceMm', input.rearTireCircumferenceMm);
    this.validatePositiveNumber('rearTireDiameterIn', input.rearTireDiameterIn);
    this.validatePositiveNumber('crankLengthMm', input.crankLengthMm);

    const ratio = input.chainringTeeth / input.rearCogTeeth;
    const wheelRadiusIn = input.rearTireDiameterIn / 2;
    const crankLengthIn = input.crankLengthMm / MM_PER_INCH;

    const rolloutM = roundTo(
      ratio * (input.rearTireCircumferenceMm / MM_PER_METER),
      GEARING_DECIMALS,
    );
    const gearInches = roundTo(ratio * input.rearTireDiameterIn, GEARING_DECIMALS);
    const gainRatio = roundTo(ratio * (wheelRadiusIn / crankLengthIn), GEARING_DECIMALS);

    return Object.freeze({
      rolloutM,
      gearInches,
      gainRatio,
    });
  }

  private validatePositiveInteger(field: string, value: number): void {
    if (!Number.isFinite(value) || !Number.isInteger(value) || value <= 0) {
      throw EquipmentErrors.invalidGearingInput(
        field,
        `${field} must be a positive integer`,
      );
    }
  }

  private validatePositiveNumber(field: string, value: number): void {
    if (!Number.isFinite(value) || value <= 0) {
      throw EquipmentErrors.invalidGearingInput(
        field,
        `${field} must be a finite positive number`,
      );
    }
  }
}
