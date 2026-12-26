import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { TypeOrmUserRepository } from '../../../src/modules/iam/infrastructure/persistence/repositories/typeorm-user.repository';
import { User } from '../../../src/modules/iam/domain/entities/user.entity';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { TypeOrmUnitOfWork } from '../../../src/shared/infrastructure/typeorm/typeorm-unit-of-work';
import { FixedClock } from '../../../src/shared/testing/fixed-clock';
import { insertAthleteProfile } from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmUserRepository (Integration)', () => {
  let ds: DataSource;
  let tem: TransactionalEntityManager;
  let uow: TypeOrmUnitOfWork;
  let repo: TypeOrmUserRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    tem = new TransactionalEntityManager(ds);
    uow = new TypeOrmUnitOfWork(ds, tem);
    repo = new TypeOrmUserRepository(tem);
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('[INT-IAMR-01] should save, findById, findByEmail, existsByEmail and update updatedAt on second save', async () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const user = User.create(
      {
        email: 'mariana@bmx.co',
        passwordHash: '$argon2id$hash',
        firstName: 'Mariana',
        lastName: 'Pajon',
      },
      clock,
    );

    await repo.save(user);

    expect(await repo.existsByEmail('mariana@bmx.co')).toBe(true);
    expect(await repo.existsByEmail('missing@bmx.co')).toBe(false);
    expect((await repo.findById(user.id))?.toSnapshot()).toEqual(user.toSnapshot());
    expect((await repo.findByEmail('mariana@bmx.co'))?.id).toBe(user.id);
    expect(await repo.findById(randomUUID())).toBeNull();
    expect(await repo.findByEmail('missing@bmx.co')).toBeNull();

    clock.advanceMs(30_000);
    user.deactivate(clock);
    await repo.save(user);

    const updated = await repo.findById(user.id);
    expect(updated?.isActive).toBe(false);
    expect(updated?.updatedAt.toISOString()).toBe('2026-01-15T12:00:30.000Z');
  });

  it('[INT-IAMR-02] should resolve findAuthContext with and without an athleteProfile', async () => {
    const clock = new FixedClock();
    const user = User.create(
      {
        email: 'ctx@bmx.co',
        passwordHash: 'hash',
        firstName: 'Carlos',
        lastName: 'Ramirez',
      },
      clock,
    );
    await repo.save(user);

    expect(await repo.findAuthContext(user.id)).toEqual({
      userId: user.id,
      email: 'ctx@bmx.co',
      isActive: true,
      athleteProfileId: null,
    });

    const profile = await insertAthleteProfile(ds, { userId: user.id });
    expect(await repo.findAuthContext(user.id)).toEqual({
      userId: user.id,
      email: 'ctx@bmx.co',
      isActive: true,
      athleteProfileId: profile.id,
    });

    expect(await repo.findAuthContext(randomUUID())).toBeNull();
  });

  it('[INT-IAMR-11] should rollback UserRepository.save when UnitOfWork fails', async () => {
    const clock = new FixedClock();
    const user = User.create(
      { email: 'tx@bmx.co', passwordHash: 'h', firstName: 'A', lastName: 'B' },
      clock,
    );

    await expect(
      uow.run(async () => {
        await repo.save(user);
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');

    expect(await repo.findById(user.id)).toBeNull();
  });
});
