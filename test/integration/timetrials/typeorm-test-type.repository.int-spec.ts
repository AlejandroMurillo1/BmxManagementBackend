import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { TestType } from '../../../src/modules/timetrials/domain/entities/test-type.entity';
import { TestTypeCategory } from '../../../src/modules/timetrials/domain/enums/test-type-category.enum';
import { TypeOrmTestTypeRepository } from '../../../src/modules/timetrials/infrastructure/persistence/repositories/typeorm-test-type.repository';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { insertOrganization, insertUser } from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmTestTypeRepository (Integration)', () => {
  let ds: DataSource;
  let repo: TypeOrmTestTypeRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    repo = new TypeOrmTestTypeRepository(new TransactionalEntityManager(ds));
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('[INT-TTR-02] should save, findById, check existsByNameInScope (global vs org) and listAvailableForOrganization (4 globals + own org, excluding other orgs)', async () => {
    const user = await insertUser(ds);
    const orgA = await insertOrganization(ds, { createdBy: user.id });
    const orgB = await insertOrganization(ds, { createdBy: user.id });

    const orgAType = TestType.createForOrganization({
      organizationId: orgA.id,
      name: 'Sprint 30m Club A',
      category: TestTypeCategory.SPRINT,
      distanceMeters: 30,
    });
    const orgBType = TestType.createForOrganization({
      organizationId: orgB.id,
      name: 'Sprint 40m Club B',
      category: TestTypeCategory.SPRINT,
      distanceMeters: 40,
    });
    await repo.save(orgAType);
    await repo.save(orgBType);

    expect((await repo.findById(orgAType.id))?.toSnapshot()).toEqual(
      orgAType.toSnapshot(),
    );
    expect(await repo.findById(randomUUID())).toBeNull();

    // Global vs organization scope check
    expect(await repo.existsByNameInScope(null, '  holeshot ')).toBe(true);
    expect(await repo.existsByNameInScope(null, 'Sprint 30m Club A')).toBe(false);
    expect(await repo.existsByNameInScope(orgA.id, ' sprint 30m club a ')).toBe(true);
    expect(await repo.existsByNameInScope(orgB.id, 'Sprint 30m Club A')).toBe(false);

    // Global-only list (null orgId) -> 4 seeded globals
    const globalsOnly = await repo.listAvailableForOrganization(null);
    expect(globalsOnly).toHaveLength(4);
    expect(globalsOnly.every((t) => t.isGlobal())).toBe(true);

    // Org A list -> 4 globals + 1 Org A custom = 5 (excludes Org B custom)
    const availableForOrgA = await repo.listAvailableForOrganization(orgA.id);
    expect(availableForOrgA).toHaveLength(5);
    expect(availableForOrgA.some((t) => t.id === orgAType.id)).toBe(true);
    expect(availableForOrgA.some((t) => t.id === orgBType.id)).toBe(false);
  });
});
