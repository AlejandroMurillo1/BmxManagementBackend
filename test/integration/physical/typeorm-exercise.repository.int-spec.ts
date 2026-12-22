import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { Exercise } from '../../../src/modules/physical/domain/entities/exercise.entity';
import { ExerciseCategory } from '../../../src/modules/physical/domain/enums/exercise-category.enum';
import { TypeOrmExerciseRepository } from '../../../src/modules/physical/infrastructure/persistence/repositories/typeorm-exercise.repository';
import { SEEDED_EXERCISE_BACK_SQUAT_ID } from '../../../src/modules/physical/testing/physical.fixtures';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { insertOrganization, insertUser } from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmExerciseRepository (Integration)', () => {
  let ds: DataSource;
  let repo: TypeOrmExerciseRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    repo = new TypeOrmExerciseRepository(new TransactionalEntityManager(ds));
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('should save, findById, findByIds, check existsByNameInScope (global vs org) and listAvailableForOrganization (5 globals + own org)', async () => {
    const user = await insertUser(ds);
    const orgA = await insertOrganization(ds, { createdBy: user.id });
    const orgB = await insertOrganization(ds, { createdBy: user.id });

    const orgAExercise = Exercise.createForOrganization({
      organizationId: orgA.id,
      name: 'Salto Cajón 95cm',
      category: ExerciseCategory.PLYOMETRICS,
    });
    const orgBExercise = Exercise.createForOrganization({
      organizationId: orgB.id,
      name: 'Remo Pendlay Club B',
      category: ExerciseCategory.STRENGTH,
    });

    await repo.save(orgAExercise);
    await repo.save(orgBExercise);

    expect((await repo.findById(orgAExercise.id))?.toSnapshot()).toEqual(
      orgAExercise.toSnapshot(),
    );
    expect(await repo.findById(randomUUID())).toBeNull();

    expect(await repo.findByIds([])).toEqual([]);
    const byIds = await repo.findByIds([
      SEEDED_EXERCISE_BACK_SQUAT_ID,
      orgAExercise.id,
    ]);
    expect(byIds.map((e) => e.id).sort()).toEqual(
      [SEEDED_EXERCISE_BACK_SQUAT_ID, orgAExercise.id].sort(),
    );

    expect(await repo.existsByNameInScope(null, '  power clean ')).toBe(true);
    expect(await repo.existsByNameInScope(null, 'Salto Cajón 95cm')).toBe(false);
    expect(await repo.existsByNameInScope(orgA.id, ' salto cajón 95cm ')).toBe(true);
    expect(await repo.existsByNameInScope(orgB.id, 'Salto Cajón 95cm')).toBe(false);

    const globalsOnly = await repo.listAvailableForOrganization(null);
    expect(globalsOnly).toHaveLength(5);
    expect(globalsOnly.every((e) => e.isGlobal())).toBe(true);

    const availableForOrgA = await repo.listAvailableForOrganization(orgA.id);
    expect(availableForOrgA).toHaveLength(6);
    expect(availableForOrgA.some((e) => e.id === orgAExercise.id)).toBe(true);
    expect(availableForOrgA.some((e) => e.id === orgBExercise.id)).toBe(false);
  });
});
