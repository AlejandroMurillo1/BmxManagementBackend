import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/application/unit-of-work.port';
import { CLOCK, type Clock } from '../../../../shared/domain/clock';
import { athleteProfileRequired } from '../../../../shared/domain/errors/common.errors';
import { BikeSetup } from '../../domain/entities/bike-setup.entity';
import type { TireSpec } from '../../domain/entities/tire-spec.entity';
import type { WheelClass } from '../../domain/enums/wheel-class.enum';
import { EquipmentErrors } from '../../domain/errors/equipment.errors';
import {
  BIKE_SETUP_REPOSITORY,
  type BikeSetupRepository,
} from '../../domain/repositories/bike-setup.repository.interface';
import {
  TIRE_SPEC_REPOSITORY,
  type TireSpecRepository,
} from '../../domain/repositories/tire-spec.repository.interface';
import { BikeSnapshotBuilderService } from '../../domain/services/bike-snapshot-builder.service';
import { GearingCalculatorService } from '../../domain/services/gearing-calculator.service';
import type {
  BikeSnapshotV1,
  ComputedGearing,
  GearingInput,
} from '../../domain/value-objects/bike-snapshot';
import type {
  BikeSetupSummary,
  BuildBikeSnapshotRequest,
} from '../equipment.facade.types';
import type { BikeSetupView } from '../views/bike-setup.view';

export interface CreateBikeSetupServiceInput {
  readonly name: string;
  readonly wheelClass: WheelClass;
  readonly frame?: string | null;
  readonly frameSize?: string | null;
  readonly handlebar?: string | null;
  readonly handlebarRiseIn?: number | null;
  readonly crankLengthMm: number;
  readonly chainringTeeth: number;
  readonly rearCogTeeth: number;
  readonly rearTireId: string;
  readonly frontTireId?: string | null;
  readonly defaultPsiFront?: number | null;
  readonly defaultPsiRear?: number | null;
  readonly isPrimary?: boolean;
}

export interface UpdateBikeSetupServiceInput {
  readonly name?: string;
  readonly wheelClass?: WheelClass;
  readonly frame?: string | null;
  readonly frameSize?: string | null;
  readonly handlebar?: string | null;
  readonly handlebarRiseIn?: number | null;
  readonly crankLengthMm?: number;
  readonly chainringTeeth?: number;
  readonly rearCogTeeth?: number;
  readonly rearTireId?: string;
  readonly frontTireId?: string | null;
  readonly defaultPsiFront?: number | null;
  readonly defaultPsiRear?: number | null;
  readonly isPrimary?: boolean;
}

export interface CalculateGearingInput {
  readonly chainringTeeth: number;
  readonly rearCogTeeth: number;
  readonly rearTireId: string;
  readonly crankLengthMm: number;
}

@Injectable()
export class BikeSetupService {
  constructor(
    @Inject(BIKE_SETUP_REPOSITORY)
    private readonly bikeRepo: BikeSetupRepository,
    @Inject(TIRE_SPEC_REPOSITORY)
    private readonly tireSpecRepo: TireSpecRepository,
    private readonly gearingCalculator: GearingCalculatorService,
    private readonly snapshotBuilder: BikeSnapshotBuilderService,
    @Inject(UNIT_OF_WORK)
    private readonly uow: UnitOfWork,
    @Inject(CLOCK)
    private readonly clock: Clock,
  ) {}

  async create(
    athleteId: string | null,
    input: CreateBikeSetupServiceInput,
  ): Promise<BikeSetupView> {
    const ownerAthleteId = this.requireAthleteId(athleteId);
    const rearTire = await this.requireTireSpec('rearTireId', input.rearTireId);
    const frontTire =
      input.frontTireId !== undefined && input.frontTireId !== null
        ? await this.requireTireSpec('frontTireId', input.frontTireId)
        : null;

    const bike = BikeSetup.create(
      {
        athleteId: ownerAthleteId,
        name: input.name,
        wheelClass: input.wheelClass,
        frame: input.frame,
        frameSize: input.frameSize,
        handlebar: input.handlebar,
        handlebarRiseIn: input.handlebarRiseIn,
        crankLengthMm: input.crankLengthMm,
        chainringTeeth: input.chainringTeeth,
        rearCogTeeth: input.rearCogTeeth,
        defaultPsiFront: input.defaultPsiFront,
        defaultPsiRear: input.defaultPsiRear,
      },
      rearTire,
      frontTire,
      this.clock,
    );

    await this.uow.run(async () => {
      const activeCount = await this.bikeRepo.countActiveByAthlete(ownerAthleteId);
      const shouldBePrimary = activeCount === 0 || input.isPrimary === true;

      if (shouldBePrimary) {
        if (activeCount > 0) {
          await this.bikeRepo.clearPrimaryForAthlete(ownerAthleteId);
        }
        bike.markPrimary(this.clock);
      }

      await this.bikeRepo.save(bike);
    });

    return this.toView(bike, rearTire);
  }

  async list(athleteId: string | null, includeArchived = false): Promise<BikeSetupView[]> {
    const ownerAthleteId = this.requireAthleteId(athleteId);
    const bikes = await this.bikeRepo.listByAthlete(ownerAthleteId, includeArchived);
    if (bikes.length === 0) {
      return [];
    }

    const uniqueRearTireIds = Array.from(new Set(bikes.map((b) => b.rearTireId)));
    const rearTires = await this.tireSpecRepo.findByIds(uniqueRearTireIds);
    const tireById = new Map(rearTires.map((tire) => [tire.id, tire]));

    return bikes.map((bike) => {
      const rearTire = tireById.get(bike.rearTireId);
      if (!rearTire) {
        throw EquipmentErrors.tireSpecNotFound('rearTireId');
      }
      return this.toView(bike, rearTire);
    });
  }

  async getOwned(athleteId: string | null, bikeSetupId: string): Promise<BikeSetupView> {
    const ownerAthleteId = this.requireAthleteId(athleteId);
    const bike = await this.requireOwnedBike(ownerAthleteId, bikeSetupId);
    const rearTire = await this.requireTireSpec('rearTireId', bike.rearTireId);
    return this.toView(bike, rearTire);
  }

  async update(
    athleteId: string | null,
    bikeSetupId: string,
    patch: UpdateBikeSetupServiceInput,
  ): Promise<BikeSetupView> {
    const ownerAthleteId = this.requireAthleteId(athleteId);
    const bike = await this.requireOwnedBike(ownerAthleteId, bikeSetupId);

    const targetRearTireId =
      patch.rearTireId !== undefined ? patch.rearTireId : bike.rearTireId;
    const rearTire = await this.requireTireSpec('rearTireId', targetRearTireId);

    const targetFrontTireId =
      patch.frontTireId !== undefined ? patch.frontTireId : bike.frontTireId;
    const frontTire =
      targetFrontTireId !== null
        ? await this.requireTireSpec('frontTireId', targetFrontTireId)
        : null;

    bike.update(patch, rearTire, frontTire, this.clock);

    await this.uow.run(async () => {
      if (patch.isPrimary === true && !bike.isPrimary) {
        await this.bikeRepo.clearPrimaryForAthlete(ownerAthleteId);
        bike.markPrimary(this.clock);
      } else if (patch.isPrimary === false && bike.isPrimary) {
        bike.unmarkPrimary(this.clock);
      }

      await this.bikeRepo.save(bike);
    });

    return this.toView(bike, rearTire);
  }

  async setPrimary(athleteId: string | null, bikeSetupId: string): Promise<BikeSetupView> {
    const ownerAthleteId = this.requireAthleteId(athleteId);
    const bike = await this.requireOwnedBike(ownerAthleteId, bikeSetupId);

    if (!bike.isActive) {
      throw EquipmentErrors.bikeSetupArchived();
    }

    const rearTire = await this.requireTireSpec('rearTireId', bike.rearTireId);

    if (bike.isPrimary) {
      return this.toView(bike, rearTire);
    }

    await this.uow.run(async () => {
      await this.bikeRepo.clearPrimaryForAthlete(ownerAthleteId);
      bike.markPrimary(this.clock);
      await this.bikeRepo.save(bike);
    });

    return this.toView(bike, rearTire);
  }

  async archive(athleteId: string | null, bikeSetupId: string): Promise<void> {
    const ownerAthleteId = this.requireAthleteId(athleteId);
    const bike = await this.requireOwnedBike(ownerAthleteId, bikeSetupId);

    if (!bike.isActive) {
      return;
    }

    bike.archive(this.clock);
    await this.bikeRepo.save(bike);
  }

  async calculateGearing(input: CalculateGearingInput): Promise<ComputedGearing> {
    const rearTire = await this.requireTireSpec('rearTireId', input.rearTireId);
    return this.gearingCalculator.compute({
      chainringTeeth: input.chainringTeeth,
      rearCogTeeth: input.rearCogTeeth,
      rearTireCircumferenceMm: rearTire.effectiveCircumferenceMm,
      rearTireDiameterIn: rearTire.effectiveDiameterIn,
      crankLengthMm: input.crankLengthMm,
    });
  }

  computeGearing(input: GearingInput): ComputedGearing {
    return this.gearingCalculator.compute(input);
  }

  async findSummaryById(bikeSetupId: string): Promise<BikeSetupSummary | null> {
    const bike = await this.bikeRepo.findById(bikeSetupId);
    if (!bike) {
      return null;
    }
    const rearTire = await this.requireTireSpec('rearTireId', bike.rearTireId);
    return this.toSummary(bike, rearTire);
  }

  async findPrimarySummaryByAthlete(athleteId: string): Promise<BikeSetupSummary | null> {
    const bike = await this.bikeRepo.findPrimaryByAthlete(athleteId);
    if (!bike) {
      return null;
    }
    const rearTire = await this.requireTireSpec('rearTireId', bike.rearTireId);
    return this.toSummary(bike, rearTire);
  }

  async buildSnapshot(request: BuildBikeSnapshotRequest): Promise<BikeSnapshotV1> {
    let bike: BikeSetup | null;

    if (request.bikeSetupId !== null) {
      bike = await this.bikeRepo.findById(request.bikeSetupId);
      if (!bike) {
        throw EquipmentErrors.bikeSetupNotFound();
      }
      if (bike.athleteId !== request.athleteId) {
        throw EquipmentErrors.bikeSetupNotOwned();
      }
    } else {
      bike = await this.bikeRepo.findPrimaryByAthlete(request.athleteId);
      if (!bike) {
        throw EquipmentErrors.bikeSetupRequired();
      }
    }

    const tireIds =
      bike.frontTireId !== null && bike.frontTireId !== bike.rearTireId
        ? [bike.rearTireId, bike.frontTireId]
        : [bike.rearTireId];

    const tires = await this.tireSpecRepo.findByIds(tireIds);
    const tireById = new Map(tires.map((tire) => [tire.id, tire]));

    const rearTire = tireById.get(bike.rearTireId);
    if (!rearTire) {
      throw EquipmentErrors.tireSpecNotFound('rearTireId');
    }

    let frontTire: TireSpec | null = null;
    if (bike.frontTireId !== null) {
      frontTire = tireById.get(bike.frontTireId) ?? null;
      if (!frontTire) {
        throw EquipmentErrors.tireSpecNotFound('frontTireId');
      }
    }

    return this.snapshotBuilder.build({
      bike,
      rearTire,
      frontTire,
      psiFront: request.psiFront,
      psiRear: request.psiRear,
      capturedAt: this.clock.now(),
    });
  }

  private requireAthleteId(athleteId: string | null): string {
    if (!athleteId) {
      throw athleteProfileRequired();
    }
    return athleteId;
  }

  private async requireOwnedBike(
    athleteId: string,
    bikeSetupId: string,
  ): Promise<BikeSetup> {
    const bike = await this.bikeRepo.findById(bikeSetupId);
    if (!bike || bike.athleteId !== athleteId) {
      throw EquipmentErrors.bikeSetupNotFound();
    }
    return bike;
  }

  private async requireTireSpec(
    field: 'rearTireId' | 'frontTireId',
    tireSpecId: string,
  ): Promise<TireSpec> {
    const spec = await this.tireSpecRepo.findById(tireSpecId);
    if (!spec) {
      throw EquipmentErrors.tireSpecNotFound(field);
    }
    return spec;
  }

  private computeBikeGearing(bike: BikeSetup, rearTire: TireSpec): ComputedGearing {
    return this.gearingCalculator.compute({
      chainringTeeth: bike.chainringTeeth,
      rearCogTeeth: bike.rearCogTeeth,
      rearTireCircumferenceMm: rearTire.effectiveCircumferenceMm,
      rearTireDiameterIn: rearTire.effectiveDiameterIn,
      crankLengthMm: bike.crankLengthMm,
    });
  }

  private toView(bike: BikeSetup, rearTire: TireSpec): BikeSetupView {
    const snap = bike.toSnapshot();
    return {
      ...snap,
      computedGearing: this.computeBikeGearing(bike, rearTire),
    };
  }

  private toSummary(bike: BikeSetup, rearTire: TireSpec): BikeSetupSummary {
    return {
      id: bike.id,
      athleteId: bike.athleteId,
      name: bike.name,
      wheelClass: bike.wheelClass,
      isPrimary: bike.isPrimary,
      isActive: bike.isActive,
      computedGearing: this.computeBikeGearing(bike, rearTire),
    };
  }
}
