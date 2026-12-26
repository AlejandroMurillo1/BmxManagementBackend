import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { TimeTrialRound } from '../../../src/modules/timetrials/domain/entities/time-trial-round.entity';
import { TypeOrmTimeTrialRoundRepository } from '../../../src/modules/timetrials/infrastructure/persistence/repositories/typeorm-time-trial-round.repository';
import { aRecordedBikeSnapshot } from '../../../src/modules/timetrials/testing/timetrials.fixtures';
import { Visibility } from '../../../src/shared/domain/visibility.enum';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { FixedClock } from '../../../src/shared/testing/fixed-clock';
import {
  insertAthleteProfile,
  insertBikeSetup,
  insertOrganization,
  insertTimeTrialBlock,
  insertTrainingSession,
  insertUser,
} from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmTimeTrialRoundRepository (Integration)', () => {
  let ds: DataSource;
  let repo: TypeOrmTimeTrialRoundRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    repo = new TypeOrmTimeTrialRoundRepository(new TransactionalEntityManager(ds));
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('[INT-TTR-03] [INT-TTR-04] should save & restore JSONB bike_snapshot/splits bit-for-bit, check duplicate roundNumber and pass immutability trigger on updateValidationState', async () => {
    const clock = new FixedClock('2026-04-02T14:30:00.000Z');
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });
    const bike = await insertBikeSetup(ds, { athleteId: athlete.id, isPrimary: true });
    const org = await insertOrganization(ds, { createdBy: user.id });
    const session = await insertTrainingSession(ds, {
      organizationId: org.id,
      trackId: '20000000-0000-4000-8000-000000000001',
      createdBy: user.id,
    });
    const block = await insertTimeTrialBlock(ds, {
      sessionId: session.id,
      createdBy: user.id,
    });

    const snapshot = aRecordedBikeSnapshot({ bikeSetupId: bike.id });
    const round = TimeTrialRound.recordOnlineRound(
      {
        blockId: block.id,
        athleteId: athlete.id,
        roundNumber: 1,
        timeMs: 32450,
        reactionTimeMs: 142,
        restSeconds: 180,
        splits: [
          { label: 'Holeshot', timeMs: 3120 },
          { label: 'Meta', timeMs: 32450 },
        ],
        bikeSetupId: bike.id,
        bikeSnapshot: snapshot,
        visibility: Visibility.ORGANIZATION,
        recordedBy: user.id,
      },
      clock,
    );

    await repo.save(round);

    expect(
      await repo.existsByBlockAthleteAndRoundNumber(block.id, athlete.id, 1),
    ).toBe(true);
    expect(
      await repo.existsByBlockAthleteAndRoundNumber(block.id, athlete.id, 2),
    ).toBe(false);

    // INT-TTR-03: bit-for-bit JSONB round-trip
    const found = await repo.findById(round.id);
    expect(found?.toSnapshot()).toEqual(round.toSnapshot());
    expect(await repo.findById(randomUUID())).toBeNull();
    expect(await repo.findByIds([])).toEqual([]);
    expect(await repo.findByIds([round.id])).toHaveLength(1);
    expect(await repo.listByBlock(block.id)).toHaveLength(1);
    expect(await repo.listByBlocks([])).toEqual([]);
    expect(await repo.listByBlocks([block.id])).toHaveLength(1);

    // INT-TTR-04: updateValidationState passes trg_tt_rounds_immutability
    round.invalidateRound('Caída en segunda recta');
    await repo.updateValidationState(round);

    const invalidated = await repo.findById(round.id);
    expect(invalidated?.isValid).toBe(false);
    expect(invalidated?.invalidationReason).toBe('Caída en segunda recta');
  });

  it('[INT-TTR-05] should filter listByAthlete by visibility scope (OWNER vs CLUB vs SELECTION), trackId, testTypeId, date range and includeInvalid', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });
    const clubA = await insertOrganization(ds, { name: 'Club A', createdBy: user.id });
    const clubB = await insertOrganization(ds, { name: 'Club B', createdBy: user.id });

    const caliTrackId = '20000000-0000-4000-8000-000000000001';
    const medellinTrackId = '20000000-0000-4000-8000-000000000002';
    const holeshotTypeId = '30000000-0000-4000-8000-000000000002';
    const fullLapTypeId = '30000000-0000-4000-8000-000000000001';

    const sessionClubA = await insertTrainingSession(ds, {
      organizationId: clubA.id,
      trackId: caliTrackId,
      createdBy: user.id,
    });
    const sessionClubB = await insertTrainingSession(ds, {
      organizationId: clubB.id,
      trackId: medellinTrackId,
      createdBy: user.id,
    });
    const sessionAutonomous = await insertTrainingSession(ds, {
      organizationId: null,
      trackId: caliTrackId,
      visibility: 'PRIVATE',
      createdBy: user.id,
    });

    const blockA = await insertTimeTrialBlock(ds, {
      sessionId: sessionClubA.id,
      testTypeId: holeshotTypeId,
      createdBy: user.id,
    });
    const blockB = await insertTimeTrialBlock(ds, {
      sessionId: sessionClubB.id,
      testTypeId: fullLapTypeId,
      createdBy: user.id,
    });
    const blockAuto = await insertTimeTrialBlock(ds, {
      sessionId: sessionAutonomous.id,
      testTypeId: holeshotTypeId,
      createdBy: user.id,
    });

    const snap = aRecordedBikeSnapshot();
    const rClubAValid = TimeTrialRound.recordOnlineRound(
      {
        blockId: blockA.id,
        athleteId: athlete.id,
        roundNumber: 1,
        timeMs: 3150,
        bikeSetupId: null,
        bikeSnapshot: snap,
        visibility: Visibility.ORGANIZATION,
        recordedAt: new Date('2026-04-01T10:00:00.000Z'),
        recordedBy: user.id,
      },
      new FixedClock('2026-04-01T10:00:00.000Z'),
    );
    const rClubAInvalid = TimeTrialRound.recordOnlineRound(
      {
        blockId: blockA.id,
        athleteId: athlete.id,
        roundNumber: 2,
        timeMs: 4900,
        bikeSetupId: null,
        bikeSnapshot: snap,
        visibility: Visibility.ORGANIZATION,
        recordedAt: new Date('2026-04-01T10:05:00.000Z'),
        recordedBy: user.id,
      },
      new FixedClock('2026-04-01T10:05:00.000Z'),
    );
    const rClubBValid = TimeTrialRound.recordOnlineRound(
      {
        blockId: blockB.id,
        athleteId: athlete.id,
        roundNumber: 1,
        timeMs: 33200,
        bikeSetupId: null,
        bikeSnapshot: snap,
        visibility: Visibility.ORGANIZATION,
        recordedAt: new Date('2026-04-02T10:00:00.000Z'),
        recordedBy: user.id,
      },
      new FixedClock('2026-04-02T10:00:00.000Z'),
    );
    const rPrivateAuto = TimeTrialRound.recordOnlineRound(
      {
        blockId: blockAuto.id,
        athleteId: athlete.id,
        roundNumber: 1,
        timeMs: 3100,
        bikeSetupId: null,
        bikeSnapshot: snap,
        visibility: Visibility.PRIVATE,
        recordedAt: new Date('2026-04-03T10:00:00.000Z'),
        recordedBy: user.id,
      },
      new FixedClock('2026-04-03T10:00:00.000Z'),
    );

    await repo.save(rClubAValid);
    await repo.save(rClubAInvalid);
    rClubAInvalid.invalidateRound('Falsa salida');
    await repo.updateValidationState(rClubAInvalid);
    await repo.save(rClubBValid);
    await repo.save(rPrivateAuto);

    // 1. OWNER scope (valid only by default -> 3 valid rounds: Club A, Club B, Private)
    const ownerValid = await repo.listByAthlete(
      athlete.id,
      {
        visibilityScope: {
          includePrivate: true,
          allOrigins: true,
          originOrganizationIds: [],
        },
      },
      { limit: 20, offset: 0 },
    );
    expect(ownerValid.total).toBe(3);

    // OWNER with includeInvalid = true -> all 4 rounds
    const ownerAll = await repo.listByAthlete(
      athlete.id,
      {
        includeInvalid: true,
        visibilityScope: {
          includePrivate: true,
          allOrigins: true,
          originOrganizationIds: [],
        },
      },
      { limit: 20, offset: 0 },
    );
    expect(ownerAll.total).toBe(4);

    // 2. SELECTION staff scope (allOrigins: true, includePrivate: false -> Club A + Club B = 2)
    const selectionScope = await repo.listByAthlete(
      athlete.id,
      {
        visibilityScope: {
          includePrivate: false,
          allOrigins: true,
          originOrganizationIds: [],
        },
      },
      { limit: 20, offset: 0 },
    );
    expect(selectionScope.total).toBe(2);
    expect(selectionScope.items.map((r) => r.id)).toEqual([
      rClubBValid.id,
      rClubAValid.id,
    ]);

    // 3. CLUB A staff scope (allOrigins: false, originOrganizationIds: [clubA.id] -> only Club A = 1)
    const clubAScope = await repo.listByAthlete(
      athlete.id,
      {
        visibilityScope: {
          includePrivate: false,
          allOrigins: false,
          originOrganizationIds: [clubA.id],
        },
      },
      { limit: 20, offset: 0 },
    );
    expect(clubAScope.total).toBe(1);
    expect(clubAScope.items[0]?.id).toBe(rClubAValid.id);

    // Empty originOrganizationIds branch
    const emptyOriginsScope = await repo.listByAthlete(
      athlete.id,
      {
        visibilityScope: {
          includePrivate: false,
          allOrigins: false,
          originOrganizationIds: [],
        },
      },
      { limit: 20, offset: 0 },
    );
    expect(emptyOriginsScope.total).toBe(0);

    // 4. Filter by trackId, testTypeId, from and to
    const filtered = await repo.listByAthlete(
      athlete.id,
      {
        trackId: caliTrackId,
        testTypeId: holeshotTypeId,
        from: new Date('2026-04-01T00:00:00.000Z'),
        to: new Date('2026-04-01T23:59:59.999Z'),
        visibilityScope: {
          includePrivate: true,
          allOrigins: true,
          originOrganizationIds: [],
        },
      },
      { limit: 10, offset: 0 },
    );
    expect(filtered.total).toBe(1);
    expect(filtered.items[0]?.id).toBe(rClubAValid.id);
  });
});
