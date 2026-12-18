import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { Track } from '../../../src/modules/timetrials/domain/entities/track.entity';
import { SurfaceType } from '../../../src/modules/timetrials/domain/enums/surface-type.enum';
import { TypeOrmTrackRepository } from '../../../src/modules/timetrials/infrastructure/persistence/repositories/typeorm-track.repository';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { FixedClock } from '../../../src/shared/testing/fixed-clock';
import { insertUser } from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmTrackRepository (Integration)', () => {
  let ds: DataSource;
  let repo: TypeOrmTrackRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    repo = new TypeOrmTrackRepository(new TransactionalEntityManager(ds));
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('[INT-TTR-01] should save, findById, check existsByNameAndCity case-insensitively and list filtering by city and verifiedOnly', async () => {
    const clock = new FixedClock('2026-04-01T10:00:00.000Z');
    const user = await insertUser(ds);

    const communityTrack = Track.createCommunityTrack(
      {
        name: 'Pista Envigado Sur',
        city: 'Envigado',
        lengthMeters: 370,
        surfaceType: SurfaceType.SOILTAC,
        createdBy: user.id,
      },
      clock,
    );
    await repo.save(communityTrack);

    const found = await repo.findById(communityTrack.id);
    expect(found?.toSnapshot()).toEqual(communityTrack.toSnapshot());
    expect(await repo.findById(randomUUID())).toBeNull();

    // Case-insensitive + trimmed existence check
    expect(await repo.existsByNameAndCity('  pista envigado sur ', ' ENVIGADO ')).toBe(
      true,
    );
    expect(await repo.existsByNameAndCity('Pista Challenger Cali', 'cali')).toBe(true);
    expect(await repo.existsByNameAndCity('Pista Inexistente', 'Cali')).toBe(false);

    // List all (4 seeded + 1 community = 5)
    const allTracks = await repo.list();
    expect(allTracks).toHaveLength(5);

    // Filter verifiedOnly = true -> 4 seeded tracks
    const verifiedOnly = await repo.list({ verifiedOnly: true });
    expect(verifiedOnly).toHaveLength(4);
    expect(verifiedOnly.every((t) => t.isVerified)).toBe(true);

    // Filter city case-insensitively
    const caliTracks = await repo.list({ city: '  cali ' });
    expect(caliTracks).toHaveLength(1);
    expect(caliTracks[0]?.name).toBe('Pista Challenger Cali');
  });
});
