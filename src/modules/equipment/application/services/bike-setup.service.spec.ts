import type { UnitOfWork } from '../../../../shared/application/unit-of-work.port';
import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { WheelClass } from '../../domain/enums/wheel-class.enum';
import type { BikeSetupRepository } from '../../domain/repositories/bike-setup.repository.interface';
import type { TireSpecRepository } from '../../domain/repositories/tire-spec.repository.interface';
import { BikeSnapshotBuilderService } from '../../domain/services/bike-snapshot-builder.service';
import { GearingCalculatorService } from '../../domain/services/gearing-calculator.service';
import { aBikeSetup, aTireSpec, aTireSpec24 } from '../../testing/equipment.fixtures';
import { BikeSetupService } from './bike-setup.service';

function setup() {
  const clock = new FixedClock('2026-02-20T12:00:00.000Z');
  const uowRunSpy = jest.fn();
  const uow: UnitOfWork = {
    async run<T>(work: () => Promise<T>): Promise<T> {
      uowRunSpy();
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

  const service = new BikeSetupService(
    bikeRepo,
    tireSpecRepo,
    gearingCalculator,
    snapshotBuilder,
    uow,
    clock,
  );

  return {
    service,
    bikeRepo,
    tireSpecRepo,
    uowRunSpy,
    clock,
  };
}

describe('BikeSetupService', () => {
  const athleteId = '550e8400-e29b-41d4-a716-446655440010';
  const otherAthleteId = '550e8400-e29b-41d4-a716-446655440099';
  const rearTire20 = aTireSpec({
    id: '10000000-0000-4000-8000-000000000006',
    sizeLabel: '20 x 1.75',
    effectiveCircumferenceMm: 1554.77,
    effectiveDiameterIn: 19.48,
  });
  const frontTire20 = aTireSpec({
    id: '10000000-0000-4000-8000-000000000007',
    sizeLabel: '20 x 1.85',
    effectiveCircumferenceMm: 1570.73,
    effectiveDiameterIn: 19.68,
  });
  const tire24 = aTireSpec24({
    id: '10000000-0000-4000-8000-000000000008',
  });

  it('[EQ-BS-01] should automatically mark the first active bike of an athlete (countActive = 0) as primary', async () => {
    const { service, bikeRepo, tireSpecRepo, uowRunSpy } = setup();
    tireSpecRepo.findById.mockResolvedValueOnce(rearTire20);
    tireSpecRepo.findById.mockResolvedValueOnce(frontTire20);
    bikeRepo.countActiveByAthlete.mockResolvedValue(0);

    const view = await service.create(athleteId, {
      name: 'Meybo Pro',
      wheelClass: WheelClass.CLASS_20,
      crankLengthMm: 175,
      chainringTeeth: 44,
      rearCogTeeth: 16,
      rearTireId: rearTire20.id,
      frontTireId: frontTire20.id,
    });

    expect(uowRunSpy).toHaveBeenCalledTimes(1);
    expect(bikeRepo.clearPrimaryForAthlete).not.toHaveBeenCalled();
    expect(bikeRepo.save).toHaveBeenCalledTimes(1);
    expect(view.isPrimary).toBe(true);
    expect(view.isActive).toBe(true);
    expect(view.computedGearing).toEqual({
      rolloutM: 4.28,
      gearInches: 53.57,
      gainRatio: 3.89,
    });
  });

  it('[EQ-BS-02] should execute clearPrimaryForAthlete strictly BEFORE save inside UnitOfWork when creating second bike with isPrimary=true', async () => {
    const { service, bikeRepo, tireSpecRepo, uowRunSpy } = setup();
    tireSpecRepo.findById.mockResolvedValueOnce(rearTire20);
    bikeRepo.countActiveByAthlete.mockResolvedValue(1);

    const view = await service.create(athleteId, {
      name: 'New Primary',
      wheelClass: WheelClass.CLASS_20,
      crankLengthMm: 175,
      chainringTeeth: 44,
      rearCogTeeth: 16,
      rearTireId: rearTire20.id,
      isPrimary: true,
    });

    expect(uowRunSpy).toHaveBeenCalledTimes(1);
    expect(bikeRepo.clearPrimaryForAthlete).toHaveBeenCalledWith(athleteId);
    expect(bikeRepo.save).toHaveBeenCalledTimes(1);
    const clearOrder = bikeRepo.clearPrimaryForAthlete.mock.invocationCallOrder[0] ?? 0;
    const saveOrder = bikeRepo.save.mock.invocationCallOrder[0] ?? 0;
    expect(clearOrder).toBeLessThan(saveOrder);
    expect(view.isPrimary).toBe(true);
  });

  it('[EQ-BS-03] should keep isPrimary=false and skip clearPrimaryForAthlete when creating a second bike without isPrimary', async () => {
    const { service, bikeRepo, tireSpecRepo } = setup();
    tireSpecRepo.findById.mockResolvedValueOnce(rearTire20);
    bikeRepo.countActiveByAthlete.mockResolvedValue(1);

    const view = await service.create(athleteId, {
      name: 'Training Spare',
      wheelClass: WheelClass.CLASS_20,
      crankLengthMm: 175,
      chainringTeeth: 43,
      rearCogTeeth: 16,
      rearTireId: rearTire20.id,
    });

    expect(view.isPrimary).toBe(false);
    expect(bikeRepo.clearPrimaryForAthlete).not.toHaveBeenCalled();
    expect(bikeRepo.save).toHaveBeenCalledTimes(1);
  });

  it('[EQ-BS-04] should reject actor without athleteProfileId across all athlete-scoped operations with ATHLETE_PROFILE_REQUIRED', async () => {
    const { service } = setup();

    await expect(
      service.create(null, {
        name: 'No Profile',
        wheelClass: WheelClass.CLASS_20,
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
        rearTireId: rearTire20.id,
      }),
    ).rejects.toMatchObject({ code: 'ATHLETE_PROFILE_REQUIRED' });

    await expect(service.list(null)).rejects.toMatchObject({
      code: 'ATHLETE_PROFILE_REQUIRED',
    });
    await expect(service.getOwned(null, 'bike-1')).rejects.toMatchObject({
      code: 'ATHLETE_PROFILE_REQUIRED',
    });
    await expect(service.update(null, 'bike-1', { name: 'X' })).rejects.toMatchObject({
      code: 'ATHLETE_PROFILE_REQUIRED',
    });
    await expect(service.setPrimary(null, 'bike-1')).rejects.toMatchObject({
      code: 'ATHLETE_PROFILE_REQUIRED',
    });
    await expect(service.archive(null, 'bike-1')).rejects.toMatchObject({
      code: 'ATHLETE_PROFILE_REQUIRED',
    });
  });

  it('[EQ-BS-05] should throw TIRE_SPEC_NOT_FOUND with field details when rearTireId or frontTireId does not exist', async () => {
    const { service, bikeRepo, tireSpecRepo } = setup();

    tireSpecRepo.findById.mockResolvedValueOnce(null);
    await expect(
      service.create(athleteId, {
        name: 'Missing Rear',
        wheelClass: WheelClass.CLASS_20,
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
        rearTireId: 'missing-rear',
      }),
    ).rejects.toMatchObject({
      code: 'TIRE_SPEC_NOT_FOUND',
      details: { field: 'rearTireId' },
    });

    tireSpecRepo.findById.mockResolvedValueOnce(rearTire20);
    tireSpecRepo.findById.mockResolvedValueOnce(null);
    await expect(
      service.create(athleteId, {
        name: 'Missing Front',
        wheelClass: WheelClass.CLASS_20,
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
        rearTireId: rearTire20.id,
        frontTireId: 'missing-front',
      }),
    ).rejects.toMatchObject({
      code: 'TIRE_SPEC_NOT_FOUND',
      details: { field: 'frontTireId' },
    });

    // Also on update
    const ownedBike = aBikeSetup({ athleteId, rearTireId: rearTire20.id, frontTireId: null });
    bikeRepo.findById.mockResolvedValueOnce(ownedBike);
    tireSpecRepo.findById.mockResolvedValueOnce(null);
    await expect(
      service.update(athleteId, ownedBike.id, { rearTireId: 'bad-rear' }),
    ).rejects.toMatchObject({
      code: 'TIRE_SPEC_NOT_FOUND',
      details: { field: 'rearTireId' },
    });
  });

  it('[EQ-BS-06] should getOwned and update owned bike (including RESTful isPrimary switching and unmarking) recalculating computedGearing', async () => {
    const { service, bikeRepo, tireSpecRepo } = setup();
    const bike = aBikeSetup({
      athleteId,
      rearTireId: rearTire20.id,
      frontTireId: frontTire20.id,
      chainringTeeth: 44,
      rearCogTeeth: 16,
      isPrimary: false,
    });

    bikeRepo.findById.mockResolvedValueOnce(bike);
    tireSpecRepo.findById.mockResolvedValueOnce(rearTire20);
    const fetched = await service.getOwned(athleteId, bike.id);
    expect(fetched.computedGearing.rolloutM).toBe(4.28);

    // Update gearing + promote to primary via PATCH { isPrimary: true }
    bikeRepo.findById.mockResolvedValueOnce(bike);
    tireSpecRepo.findById.mockResolvedValueOnce(tire24);
    const updated = await service.update(athleteId, bike.id, {
      wheelClass: WheelClass.CRUISER_24,
      rearTireId: tire24.id,
      frontTireId: null,
      crankLengthMm: 177.5,
      chainringTeeth: 41,
      rearCogTeeth: 18,
      isPrimary: true,
    });

    expect(bikeRepo.clearPrimaryForAthlete).toHaveBeenCalledWith(athleteId);
    expect(updated.isPrimary).toBe(true);
    expect(updated.wheelClass).toBe(WheelClass.CRUISER_24);
    expect(updated.computedGearing).toEqual({
      rolloutM: 4.26,
      gearInches: 53.44,
      gainRatio: 3.82,
    });

    // Update with isPrimary: false unmarks primary without clearing others
    bikeRepo.clearPrimaryForAthlete.mockClear();
    bikeRepo.findById.mockResolvedValueOnce(bike);
    tireSpecRepo.findById.mockResolvedValueOnce(tire24);
    const unmarked = await service.update(athleteId, bike.id, {
      isPrimary: false,
    });
    expect(bikeRepo.clearPrimaryForAthlete).not.toHaveBeenCalled();
    expect(unmarked.isPrimary).toBe(false);
  });

  it('[EQ-BS-07] should throw BIKE_SETUP_NOT_FOUND (anti-enumeration) when accessing, updating, promoting or archiving missing or foreign bike', async () => {
    const { service, bikeRepo } = setup();
    const foreignBike = aBikeSetup({ athleteId: otherAthleteId });

    for (const resolved of [null, foreignBike]) {
      bikeRepo.findById.mockResolvedValueOnce(resolved);
      await expect(service.getOwned(athleteId, 'bike-x')).rejects.toMatchObject({
        code: 'BIKE_SETUP_NOT_FOUND',
      });

      bikeRepo.findById.mockResolvedValueOnce(resolved);
      await expect(
        service.update(athleteId, 'bike-x', { name: 'Hack' }),
      ).rejects.toMatchObject({ code: 'BIKE_SETUP_NOT_FOUND' });

      bikeRepo.findById.mockResolvedValueOnce(resolved);
      await expect(service.setPrimary(athleteId, 'bike-x')).rejects.toMatchObject({
        code: 'BIKE_SETUP_NOT_FOUND',
      });

      bikeRepo.findById.mockResolvedValueOnce(resolved);
      await expect(service.archive(athleteId, 'bike-x')).rejects.toMatchObject({
        code: 'BIKE_SETUP_NOT_FOUND',
      });
    }
  });

  it('[EQ-BS-08] should setPrimary atomically (clearPrimaryForAthlete before save) and reject archived bike', async () => {
    const { service, bikeRepo, tireSpecRepo } = setup();
    const bike = aBikeSetup({ athleteId, rearTireId: rearTire20.id, isPrimary: false });
    bikeRepo.findById.mockResolvedValueOnce(bike);
    tireSpecRepo.findById.mockResolvedValueOnce(rearTire20);

    const view = await service.setPrimary(athleteId, bike.id);
    expect(view.isPrimary).toBe(true);
    const clearOrder = bikeRepo.clearPrimaryForAthlete.mock.invocationCallOrder[0] ?? 0;
    const saveOrder = bikeRepo.save.mock.invocationCallOrder[0] ?? 0;
    expect(clearOrder).toBeLessThan(saveOrder);

    const archived = aBikeSetup({
      athleteId,
      rearTireId: rearTire20.id,
      isPrimary: false,
      isActive: false,
    });
    bikeRepo.findById.mockResolvedValueOnce(archived);
    await expect(service.setPrimary(athleteId, archived.id)).rejects.toMatchObject({
      code: 'BIKE_SETUP_ARCHIVED',
    });
  });

  it('[EQ-BS-09] should make setPrimary idempotent with zero DB writes when bike is already primary', async () => {
    const { service, bikeRepo, tireSpecRepo, uowRunSpy } = setup();
    const alreadyPrimary = aBikeSetup({
      athleteId,
      rearTireId: rearTire20.id,
      isPrimary: true,
    });
    bikeRepo.findById.mockResolvedValueOnce(alreadyPrimary);
    tireSpecRepo.findById.mockResolvedValueOnce(rearTire20);

    const view = await service.setPrimary(athleteId, alreadyPrimary.id);
    expect(view.isPrimary).toBe(true);
    expect(uowRunSpy).not.toHaveBeenCalled();
    expect(bikeRepo.clearPrimaryForAthlete).not.toHaveBeenCalled();
    expect(bikeRepo.save).not.toHaveBeenCalled();
  });

  it('[EQ-BS-10] [EQ-BS-11] should archive primary bike without reassigning another primary, and be idempotent on already archived bike', async () => {
    const { service, bikeRepo } = setup();
    const primaryBike = aBikeSetup({
      athleteId,
      isPrimary: true,
      isActive: true,
    });
    bikeRepo.findById.mockResolvedValueOnce(primaryBike);

    await service.archive(athleteId, primaryBike.id);
    expect(primaryBike.isActive).toBe(false);
    expect(primaryBike.isPrimary).toBe(false);
    expect(bikeRepo.save).toHaveBeenCalledTimes(1);

    // Second archive call is idempotent (zero writes)
    bikeRepo.save.mockClear();
    bikeRepo.findById.mockResolvedValueOnce(primaryBike);
    await service.archive(athleteId, primaryBike.id);
    expect(bikeRepo.save).not.toHaveBeenCalled();
  });

  it('[EQ-BS-12] should list bikes batch-loading rear tires in a single query without N+1 and handle empty list', async () => {
    const { service, bikeRepo, tireSpecRepo } = setup();

    bikeRepo.listByAthlete.mockResolvedValueOnce([]);
    expect(await service.list(athleteId, false)).toEqual([]);
    expect(tireSpecRepo.findByIds).not.toHaveBeenCalled();

    const bike1 = aBikeSetup({ id: 'b1', athleteId, rearTireId: rearTire20.id });
    const bike2 = aBikeSetup({
      id: 'b2',
      athleteId,
      wheelClass: WheelClass.CRUISER_24,
      rearTireId: tire24.id,
      frontTireId: null,
      isPrimary: false,
    });
    bikeRepo.listByAthlete.mockResolvedValueOnce([bike1, bike2]);
    tireSpecRepo.findByIds.mockResolvedValueOnce([rearTire20, tire24]);

    const views = await service.list(athleteId, true);
    expect(bikeRepo.listByAthlete).toHaveBeenCalledWith(athleteId, true);
    expect(tireSpecRepo.findByIds).toHaveBeenCalledTimes(1);
    expect(views).toHaveLength(2);
    expect(views[0]?.computedGearing.rolloutM).toBe(4.28);
  });

  it('[EQ-BS-13] should calculateGearing using rear tire from catalog and support synchronous computeGearing', async () => {
    const { service, tireSpecRepo } = setup();
    const torch160 = aTireSpec({
      id: '10000000-0000-4000-8000-000000000005',
      sizeLabel: '20 x 1.60',
      effectiveCircumferenceMm: 1530.84,
      effectiveDiameterIn: 19.18,
    });

    tireSpecRepo.findById.mockResolvedValueOnce(torch160);
    const result = await service.calculateGearing({
      chainringTeeth: 43,
      rearCogTeeth: 16,
      rearTireId: torch160.id,
      crankLengthMm: 170,
    });
    expect(result).toEqual({
      rolloutM: 4.11,
      gearInches: 51.55,
      gainRatio: 3.85,
    });

    tireSpecRepo.findById.mockResolvedValueOnce(null);
    await expect(
      service.calculateGearing({
        chainringTeeth: 43,
        rearCogTeeth: 16,
        rearTireId: 'unknown-id',
        crankLengthMm: 170,
      }),
    ).rejects.toMatchObject({
      code: 'TIRE_SPEC_NOT_FOUND',
      details: { field: 'rearTireId' },
    });

    expect(
      service.computeGearing({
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

  it('[EQ-BS-14] should resolve Facade summaries and build immutable snapshots (explicit, primary fallback, archived allowed, ownership & missing checks)', async () => {
    const { service, bikeRepo, tireSpecRepo } = setup();
    const ownedBike = aBikeSetup({
      id: 'bike-owned',
      athleteId,
      rearTireId: rearTire20.id,
      frontTireId: frontTire20.id,
      isPrimary: true,
      isActive: true,
    });

    // Summary helpers
    bikeRepo.findById.mockResolvedValueOnce(null);
    expect(await service.findSummaryById('missing')).toBeNull();

    bikeRepo.findById.mockResolvedValueOnce(ownedBike);
    tireSpecRepo.findById.mockResolvedValueOnce(rearTire20);
    const summary = await service.findSummaryById(ownedBike.id);
    expect(summary?.id).toBe(ownedBike.id);
    expect(summary?.computedGearing.rolloutM).toBe(4.28);

    bikeRepo.findPrimaryByAthlete.mockResolvedValueOnce(null);
    expect(await service.findPrimarySummaryByAthlete(athleteId)).toBeNull();

    bikeRepo.findPrimaryByAthlete.mockResolvedValueOnce(ownedBike);
    tireSpecRepo.findById.mockResolvedValueOnce(rearTire20);
    expect((await service.findPrimarySummaryByAthlete(athleteId))?.id).toBe(ownedBike.id);

    // Snapshot with explicit bikeSetupId
    bikeRepo.findById.mockResolvedValueOnce(ownedBike);
    tireSpecRepo.findByIds.mockResolvedValueOnce([rearTire20, frontTire20]);
    const snap1 = await service.buildSnapshot({
      athleteId,
      bikeSetupId: ownedBike.id,
      psiFront: 35,
      psiRear: 40,
    });
    expect(snap1.bikeSetupId).toBe(ownedBike.id);
    expect(snap1.psiFront).toBe(35);
    expect(Object.isFrozen(snap1)).toBe(true);

    // Snapshot with bikeSetupId = null falls back to active primary
    bikeRepo.findPrimaryByAthlete.mockResolvedValueOnce(ownedBike);
    tireSpecRepo.findByIds.mockResolvedValueOnce([rearTire20, frontTire20]);
    const snapPrimary = await service.buildSnapshot({
      athleteId,
      bikeSetupId: null,
    });
    expect(snapPrimary.bikeSetupId).toBe(ownedBike.id);

    // Snapshot with bikeSetupId = null and no primary -> BIKE_SETUP_REQUIRED
    bikeRepo.findPrimaryByAthlete.mockResolvedValueOnce(null);
    await expect(
      service.buildSnapshot({ athleteId, bikeSetupId: null }),
    ).rejects.toMatchObject({ code: 'BIKE_SETUP_REQUIRED' });

    // Snapshot with missing bike -> BIKE_SETUP_NOT_FOUND
    bikeRepo.findById.mockResolvedValueOnce(null);
    await expect(
      service.buildSnapshot({ athleteId, bikeSetupId: 'missing' }),
    ).rejects.toMatchObject({ code: 'BIKE_SETUP_NOT_FOUND' });

    // Snapshot with another athlete's bike -> BIKE_SETUP_NOT_OWNED
    bikeRepo.findById.mockResolvedValueOnce(aBikeSetup({ athleteId: otherAthleteId }));
    await expect(
      service.buildSnapshot({ athleteId, bikeSetupId: 'other-bike' }),
    ).rejects.toMatchObject({ code: 'BIKE_SETUP_NOT_OWNED' });

    // Snapshot on an ARCHIVED owned bike is ALLOWED (late offline sync!)
    const archivedOwned = aBikeSetup({
      id: 'bike-archived',
      athleteId,
      rearTireId: rearTire20.id,
      frontTireId: null,
      isPrimary: false,
      isActive: false,
    });
    bikeRepo.findById.mockResolvedValueOnce(archivedOwned);
    tireSpecRepo.findByIds.mockResolvedValueOnce([rearTire20]);
    const snapArchived = await service.buildSnapshot({
      athleteId,
      bikeSetupId: archivedOwned.id,
    });
    expect(snapArchived.bikeSetupId).toBe('bike-archived');
    expect(snapArchived.frontTire).toBeNull();
  });
});
