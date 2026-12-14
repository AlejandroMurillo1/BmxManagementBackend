import type { UnitOfWork } from '../../../shared/application/unit-of-work.port';
import { FixedClock } from '../../../shared/testing/fixed-clock';
import { WheelClass } from '../domain/enums/wheel-class.enum';
import type { BikeSetupRepository } from '../domain/repositories/bike-setup.repository.interface';
import type { TireSpecRepository } from '../domain/repositories/tire-spec.repository.interface';
import { BikeSnapshotBuilderService } from '../domain/services/bike-snapshot-builder.service';
import { GearingCalculatorService } from '../domain/services/gearing-calculator.service';
import { aBikeSetup, aTireSpec } from '../testing/equipment.fixtures';
import { EquipmentFacade } from './equipment.facade';
import { BikeSetupService } from './services/bike-setup.service';

function setup() {
  const clock = new FixedClock('2026-03-01T09:00:00.000Z');
  const uow: UnitOfWork = {
    async run<T>(work: () => Promise<T>): Promise<T> {
      return work();
    },
  };

  const bikeRepo: jest.Mocked<BikeSetupRepository> = {
    findById: jest.fn(),
    listByAthlete: jest.fn(),
    findPrimaryByAthlete: jest.fn(),
    countActiveByAthlete: jest.fn(),
    clearPrimaryForAthlete: jest.fn(),
    save: jest.fn(),
  };

  const tireSpecRepo: jest.Mocked<TireSpecRepository> = {
    findById: jest.fn(),
    findByIds: jest.fn(),
    list: jest.fn(),
  };

  const gearingCalculator = new GearingCalculatorService();
  const snapshotBuilder = new BikeSnapshotBuilderService(gearingCalculator);
  const bikeSetupService = new BikeSetupService(
    bikeRepo,
    tireSpecRepo,
    gearingCalculator,
    snapshotBuilder,
    uow,
    clock,
  );
  const facade = new EquipmentFacade(bikeSetupService);

  return { facade, bikeSetupService, bikeRepo, tireSpecRepo };
}

describe('EquipmentFacade', () => {
  const athleteId = '550e8400-e29b-41d4-a716-446655440010';
  const otherAthleteId = '550e8400-e29b-41d4-a716-446655440099';
  const rearTire = aTireSpec({
    id: '10000000-0000-4000-8000-000000000006',
    sizeLabel: '20 x 1.75',
  });
  const frontTire = aTireSpec({
    id: '10000000-0000-4000-8000-000000000007',
    sizeLabel: '20 x 1.85',
    effectiveCircumferenceMm: 1570.73,
    effectiveDiameterIn: 19.68,
  });

  it('[EQ-FAC-01] should build immutable BikeSnapshotV1 when owned bikeSetupId is provided', async () => {
    const { facade, bikeRepo, tireSpecRepo } = setup();
    const bike = aBikeSetup({
      athleteId,
      rearTireId: rearTire.id,
      frontTireId: frontTire.id,
    });
    bikeRepo.findById.mockResolvedValueOnce(bike);
    tireSpecRepo.findByIds.mockResolvedValueOnce([rearTire, frontTire]);

    const snapshot = await facade.buildBikeSnapshot({
      athleteId,
      bikeSetupId: bike.id,
      psiFront: 32,
      psiRear: 45,
    });

    expect(snapshot.schemaVersion).toBe(1);
    expect(snapshot.bikeSetupId).toBe(bike.id);
    expect(snapshot.psiFront).toBe(32);
    expect(snapshot.psiRear).toBe(45);
    expect(snapshot.capturedAt).toBe('2026-03-01T09:00:00.000Z');
    expect(snapshot.computedGearing).toEqual({
      rolloutM: 4.28,
      gearInches: 53.57,
      gainRatio: 3.89,
    });
    expect(Object.isFrozen(snapshot)).toBe(true);
  });

  it('[EQ-FAC-02] should fall back to active primary bike when bikeSetupId is null', async () => {
    const { facade, bikeRepo, tireSpecRepo } = setup();
    const primary = aBikeSetup({
      athleteId,
      rearTireId: rearTire.id,
      frontTireId: null,
      isPrimary: true,
    });
    bikeRepo.findPrimaryByAthlete.mockResolvedValueOnce(primary);
    tireSpecRepo.findByIds.mockResolvedValueOnce([rearTire]);

    const snapshot = await facade.buildBikeSnapshot({
      athleteId,
      bikeSetupId: null,
    });

    expect(snapshot.bikeSetupId).toBe(primary.id);
    expect(snapshot.frontTire).toBeNull();
  });

  it('[EQ-FAC-03] should throw BIKE_SETUP_REQUIRED when bikeSetupId is null and athlete has no primary bike', async () => {
    const { facade, bikeRepo } = setup();
    bikeRepo.findPrimaryByAthlete.mockResolvedValueOnce(null);

    await expect(
      facade.buildBikeSnapshot({ athleteId, bikeSetupId: null }),
    ).rejects.toMatchObject({ code: 'BIKE_SETUP_REQUIRED' });
  });

  it('[EQ-FAC-04] should throw BIKE_SETUP_NOT_OWNED when bikeSetupId belongs to another athlete', async () => {
    const { facade, bikeRepo } = setup();
    bikeRepo.findById.mockResolvedValueOnce(aBikeSetup({ athleteId: otherAthleteId }));

    await expect(
      facade.buildBikeSnapshot({ athleteId, bikeSetupId: 'foreign-bike' }),
    ).rejects.toMatchObject({ code: 'BIKE_SETUP_NOT_OWNED' });
  });

  it('[EQ-FAC-05] should throw BIKE_SETUP_NOT_FOUND when bikeSetupId does not exist', async () => {
    const { facade, bikeRepo } = setup();
    bikeRepo.findById.mockResolvedValueOnce(null);

    await expect(
      facade.buildBikeSnapshot({ athleteId, bikeSetupId: 'missing-bike' }),
    ).rejects.toMatchObject({ code: 'BIKE_SETUP_NOT_FOUND' });
  });

  it('[EQ-FAC-06] should allow building BikeSnapshotV1 for an archived owned bike (late offline sync)', async () => {
    const { facade, bikeRepo, tireSpecRepo } = setup();
    const archivedBike = aBikeSetup({
      athleteId,
      rearTireId: rearTire.id,
      frontTireId: null,
      isPrimary: false,
      isActive: false,
    });
    bikeRepo.findById.mockResolvedValueOnce(archivedBike);
    tireSpecRepo.findByIds.mockResolvedValueOnce([rearTire]);

    const snapshot = await facade.buildBikeSnapshot({
      athleteId,
      bikeSetupId: archivedBike.id,
    });

    expect(snapshot.bikeSetupId).toBe(archivedBike.id);
  });

  it('[EQ-FAC-07] should resolve getBikeSetup, getPrimaryBikeSetup (found and null) and computeGearing via BikeSetupService', async () => {
    const { facade, bikeRepo, tireSpecRepo } = setup();
    const bike = aBikeSetup({
      athleteId,
      rearTireId: rearTire.id,
      wheelClass: WheelClass.CLASS_20,
    });

    bikeRepo.findById.mockResolvedValueOnce(bike);
    tireSpecRepo.findById.mockResolvedValueOnce(rearTire);
    const summary = await facade.getBikeSetup(bike.id);
    expect(summary).toEqual({
      id: bike.id,
      athleteId,
      name: bike.name,
      wheelClass: WheelClass.CLASS_20,
      isPrimary: true,
      isActive: true,
      computedGearing: {
        rolloutM: 4.28,
        gearInches: 53.57,
        gainRatio: 3.89,
      },
    });

    bikeRepo.findById.mockResolvedValueOnce(null);
    expect(await facade.getBikeSetup('missing')).toBeNull();

    bikeRepo.findPrimaryByAthlete.mockResolvedValueOnce(bike);
    tireSpecRepo.findById.mockResolvedValueOnce(rearTire);
    expect((await facade.getPrimaryBikeSetup(athleteId))?.id).toBe(bike.id);

    bikeRepo.findPrimaryByAthlete.mockResolvedValueOnce(null);
    expect(await facade.getPrimaryBikeSetup(athleteId)).toBeNull();

    expect(
      facade.computeGearing({
        chainringTeeth: 44,
        rearCogTeeth: 16,
        rearTireCircumferenceMm: 1554.77,
        rearTireDiameterIn: 19.48,
        crankLengthMm: 175,
      }),
    ).toEqual({
      rolloutM: 4.28,
      gearInches: 53.57,
      gainRatio: 3.89,
    });
  });
});
