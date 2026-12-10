import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { Organization } from '../../../src/modules/iam/domain/entities/organization.entity';
import { OrganizationType } from '../../../src/modules/iam/domain/enums/organization-type.enum';
import { TypeOrmOrganizationRepository } from '../../../src/modules/iam/infrastructure/persistence/repositories/typeorm-organization.repository';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { FixedClock } from '../../../src/shared/testing/fixed-clock';
import { insertUser } from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmOrganizationRepository (Integration)', () => {
  let ds: DataSource;
  let repo: TypeOrmOrganizationRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    repo = new TypeOrmOrganizationRepository(new TransactionalEntityManager(ds));
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('should save and findById Organization and return null when missing', async () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const creator = await insertUser(ds);
    const org = Organization.create(
      {
        name: 'Selección Antioquia',
        type: OrganizationType.SELECTION,
        city: 'Medellín',
        createdBy: creator.id,
      },
      clock,
    );

    await repo.save(org);

    expect((await repo.findById(org.id))?.toSnapshot()).toEqual(org.toSnapshot());
    expect(await repo.findById(randomUUID())).toBeNull();
  });
});
