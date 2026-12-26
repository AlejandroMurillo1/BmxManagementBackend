import type { BikeSetup } from '../entities/bike-setup.entity';
import type { TireSpec } from '../entities/tire-spec.entity';
import { EquipmentErrors } from '../errors/equipment.errors';
import type { BikeSnapshotV1 } from '../value-objects/bike-snapshot';
import type { GearingCalculatorService } from './gearing-calculator.service';

export interface BuildBikeSnapshotInput {
  readonly bike: BikeSetup;
  readonly rearTire: TireSpec;
  readonly frontTire: TireSpec | null;
  readonly psiFront?: number | null;
  readonly psiRear?: number | null;
  readonly capturedAt: Date;
}

export class BikeSnapshotBuilderService {
  constructor(private readonly gearingCalculator: GearingCalculatorService) {}

  build(input: BuildBikeSnapshotInput): BikeSnapshotV1 {
    const { bike, rearTire, frontTire, capturedAt } = input;

    if (rearTire.id !== bike.rearTireId) {
      throw EquipmentErrors.invalidBikeSetup(
        'rearTireId',
        'Provided rearTire does not match bike.rearTireId',
      );
    }

    const providedFrontTireId = frontTire ? frontTire.id : null;
    if (providedFrontTireId !== bike.frontTireId) {
      throw EquipmentErrors.invalidBikeSetup(
        'frontTireId',
        'Provided frontTire does not match bike.frontTireId',
      );
    }

    const psiFront = this.resolvePsi('psiFront', input.psiFront, bike.defaultPsiFront);
    const psiRear = this.resolvePsi('psiRear', input.psiRear, bike.defaultPsiRear);

    const computedGearing = this.gearingCalculator.compute({
      chainringTeeth: bike.chainringTeeth,
      rearCogTeeth: bike.rearCogTeeth,
      rearTireCircumferenceMm: rearTire.effectiveCircumferenceMm,
      rearTireDiameterIn: rearTire.effectiveDiameterIn,
      crankLengthMm: bike.crankLengthMm,
    });

    return Object.freeze({
      schemaVersion: 1,
      bikeSetupId: bike.id,
      name: bike.name,
      wheelClass: bike.wheelClass,
      frame: bike.frame,
      frameSize: bike.frameSize,
      handlebar: bike.handlebar,
      handlebarRiseIn: bike.handlebarRiseIn,
      crankLengthMm: bike.crankLengthMm,
      chainringTeeth: bike.chainringTeeth,
      rearCogTeeth: bike.rearCogTeeth,
      rearTire: rearTire.toTireSnapshot(),
      frontTire: frontTire ? frontTire.toTireSnapshot() : null,
      psiFront,
      psiRear,
      computedGearing,
      capturedAt: capturedAt.toISOString(),
    });
  }

  private resolvePsi(
    field: 'psiFront' | 'psiRear',
    overridePsi: number | null | undefined,
    defaultPsi: number | null,
  ): number | null {
    if (overridePsi === undefined || overridePsi === null) {
      return defaultPsi;
    }

    if (!Number.isFinite(overridePsi) || overridePsi <= 0) {
      throw EquipmentErrors.invalidBikeSetup(field, `${field} must be a positive number`);
    }

    return overridePsi;
  }
}
