import { type IamFacade, MembershipRole } from '../../../iam';
import { ExerciseCategory } from '../../domain/enums/exercise-category.enum';
import type { ExerciseRepository } from '../../domain/repositories/exercise.repository.interface';
import { anExercise } from '../../testing/physical.fixtures';
import { ExerciseService } from './exercise.service';

describe('ExerciseService', () => {
  const actorUserId = '550e8400-e29b-41d4-a716-446655440001';
  const orgId = '550e8400-e29b-41d4-a716-446655440020';

  let exerciseRepo: jest.Mocked<ExerciseRepository>;
  let iamFacade: jest.Mocked<Pick<IamFacade, 'isStaffOf' | 'getActiveRoles'>>;
  let service: ExerciseService;

  beforeEach(() => {
    exerciseRepo = {
      findById: jest.fn(),
      findByIds: jest.fn(),
      existsByNameInScope: jest.fn(),
      listAvailableForOrganization: jest.fn(),
      save: jest.fn(),
    };
    iamFacade = {
      isStaffOf: jest.fn(),
      getActiveRoles: jest.fn(),
    };
    service = new ExerciseService(
      exerciseRepo,
      iamFacade as unknown as IamFacade,
    );
  });

  it('[PH-EXS-01] should create a custom organization exercise when actor is staff and name is unique in scope', async () => {
    iamFacade.isStaffOf.mockResolvedValue(true);
    exerciseRepo.existsByNameInScope.mockResolvedValue(false);

    const created = await service.createOrganizationExercise(actorUserId, {
      organizationId: orgId,
      name: '  Salto al Cajón 95cm  ',
      category: ExerciseCategory.PLYOMETRICS,
    });

    expect(created).toMatchObject({
      organizationId: orgId,
      name: 'Salto al Cajón 95cm',
      category: ExerciseCategory.PLYOMETRICS,
      isSystemDefault: false,
    });
    expect(exerciseRepo.existsByNameInScope).toHaveBeenCalledWith(
      orgId,
      'Salto al Cajón 95cm',
    );
    expect(exerciseRepo.save).toHaveBeenCalledTimes(1);
  });

  it('[PH-EXS-01] should reject duplicate exercise name with EXERCISE_ALREADY_EXISTS and non-staff actor with INSUFFICIENT_ORG_ROLE', async () => {
    iamFacade.isStaffOf.mockResolvedValue(false);
    await expect(
      service.createOrganizationExercise(actorUserId, {
        organizationId: orgId,
        name: 'Salto al Cajón',
        category: ExerciseCategory.PLYOMETRICS,
      }),
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_ORG_ROLE' });
    expect(exerciseRepo.save).not.toHaveBeenCalled();

    iamFacade.isStaffOf.mockResolvedValue(true);
    exerciseRepo.existsByNameInScope.mockResolvedValue(true);
    await expect(
      service.createOrganizationExercise(actorUserId, {
        organizationId: orgId,
        name: 'Salto al Cajón',
        category: ExerciseCategory.PLYOMETRICS,
      }),
    ).rejects.toMatchObject({ code: 'EXERCISE_ALREADY_EXISTS' });
    expect(exerciseRepo.save).not.toHaveBeenCalled();
  });

  it('[PH-EXS-01] should list global exercises when organizationId is omitted and validate active membership when organizationId is provided', async () => {
    const globalEx = anExercise();
    exerciseRepo.listAvailableForOrganization.mockResolvedValue([globalEx]);

    const globals = await service.listAvailableExercises(actorUserId);
    expect(globals).toEqual([globalEx.toSnapshot()]);
    expect(iamFacade.getActiveRoles).not.toHaveBeenCalled();
    expect(exerciseRepo.listAvailableForOrganization).toHaveBeenCalledWith(null);

    iamFacade.getActiveRoles.mockResolvedValue([MembershipRole.ATHLETE]);
    const orgEx = anExercise({
      id: '41000000-0000-4000-8000-000000000009',
      organizationId: orgId,
      name: 'Sprint Trineo',
      isSystemDefault: false,
    });
    exerciseRepo.listAvailableForOrganization.mockResolvedValue([globalEx, orgEx]);

    const withOrg = await service.listAvailableExercises(actorUserId, orgId);
    expect(withOrg).toHaveLength(2);
    expect(exerciseRepo.listAvailableForOrganization).toHaveBeenCalledWith(orgId);

    iamFacade.getActiveRoles.mockResolvedValue([]);
    await expect(
      service.listAvailableExercises(actorUserId, orgId),
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_ORG_ROLE' });
  });
});
