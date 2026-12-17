import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { type IamFacade, MembershipRole } from '../../../iam';
import type { TrainingCycleRepository } from '../../domain/repositories/training-cycle.repository.interface';
import { aTrainingCycle } from '../../testing/training.fixtures';
import { TrainingCycleService } from './training-cycle.service';

function setup() {
  const clock = new FixedClock('2026-03-01T10:00:00.000Z');
  const cycleRepo: jest.Mocked<TrainingCycleRepository> = {
    findById: jest.fn(),
    listByOrganization: jest.fn(),
    listPersonal: jest.fn(),
    save: jest.fn(),
  };

  const iamFacade: jest.Mocked<Pick<IamFacade, 'isStaffOf' | 'getActiveRoles'>> = {
    isStaffOf: jest.fn(),
    getActiveRoles: jest.fn(),
  };

  const service = new TrainingCycleService(
    cycleRepo,
    iamFacade as unknown as IamFacade,
    clock,
  );

  return { service, cycleRepo, iamFacade, clock };
}

describe('TrainingCycleService', () => {
  const orgId = '550e8400-e29b-41d4-a716-446655440021';
  const coachActor = {
    userId: '550e8400-e29b-41d4-a716-446655440001',
    athleteProfileId: null,
  };
  const athleteActor = {
    userId: '550e8400-e29b-41d4-a716-446655440002',
    athleteProfileId: '550e8400-e29b-41d4-a716-446655440012',
  };

  it('[TR-CS-01] should allow active COACH/PRESIDENT to create an organization cycle', async () => {
    const { service, cycleRepo, iamFacade } = setup();
    iamFacade.isStaffOf.mockResolvedValue(true);

    const view = await service.createCycle(coachActor, {
      organizationId: orgId,
      name: 'Macrociclo Copa Nacional',
      startDate: '2026-03-01',
      endDate: '2026-06-30',
      notes: 'Preparación pista',
    });

    expect(iamFacade.isStaffOf).toHaveBeenCalledWith(coachActor.userId, orgId);
    expect(cycleRepo.save).toHaveBeenCalledTimes(1);
    expect(view.organizationId).toBe(orgId);
    expect(view.createdBy).toBe(coachActor.userId);
  });

  it('[TR-CS-02] should deny non-staff user from creating an organization cycle with SESSION_MANAGEMENT_DENIED', async () => {
    const { service, cycleRepo, iamFacade } = setup();
    iamFacade.isStaffOf.mockResolvedValue(false);

    await expect(
      service.createCycle(athleteActor, {
        organizationId: orgId,
        name: 'Ciclo No Autorizado',
        startDate: '2026-03-01',
        endDate: '2026-06-30',
      }),
    ).rejects.toMatchObject({ code: 'SESSION_MANAGEMENT_DENIED' });
    expect(cycleRepo.save).not.toHaveBeenCalled();
  });

  it('[TR-CS-03] [TR-CS-04] should allow user with athleteProfile to create personal cycle and reject user without athleteProfile with ATHLETE_PROFILE_REQUIRED', async () => {
    const { service, cycleRepo } = setup();

    await expect(
      service.createCycle(coachActor, {
        name: 'Ciclo Personal Sin Perfil',
        startDate: '2026-03-01',
        endDate: '2026-03-31',
      }),
    ).rejects.toMatchObject({ code: 'ATHLETE_PROFILE_REQUIRED' });

    const view = await service.createCycle(athleteActor, {
      name: 'Mesociclo Autónomo',
      startDate: '2026-03-01',
      endDate: '2026-03-31',
    });

    expect(view.organizationId).toBeNull();
    expect(view.createdBy).toBe(athleteActor.userId);
    expect(cycleRepo.save).toHaveBeenCalledTimes(1);
  });

  it('[TR-CS-05] should list org cycles for active member, reject non-member with INSUFFICIENT_ORG_ROLE, and list personal cycles when organizationId is omitted', async () => {
    const { service, cycleRepo, iamFacade } = setup();
    const orgCycle = aTrainingCycle({ organizationId: orgId });
    const personalCycle = aTrainingCycle({
      organizationId: null,
      createdBy: athleteActor.userId,
    });

    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.ATHLETE]);
    cycleRepo.listByOrganization.mockResolvedValueOnce([orgCycle]);
    const orgList = await service.listCycles(athleteActor, orgId);
    expect(orgList).toHaveLength(1);
    expect(orgList[0]?.id).toBe(orgCycle.id);

    iamFacade.getActiveRoles.mockResolvedValueOnce([]);
    await expect(service.listCycles(athleteActor, orgId)).rejects.toMatchObject({
      code: 'INSUFFICIENT_ORG_ROLE',
    });

    cycleRepo.listPersonal.mockResolvedValueOnce([personalCycle]);
    const personalList = await service.listCycles(athleteActor);
    expect(cycleRepo.listPersonal).toHaveBeenCalledWith(athleteActor.userId);
    expect(personalList).toHaveLength(1);
  });

  it('[TR-CS-06] should update owned personal cycle or staff org cycle, and reject missing, foreign personal (404) or non-staff org update (403)', async () => {
    const { service, cycleRepo, iamFacade } = setup();

    cycleRepo.findById.mockResolvedValueOnce(null);
    await expect(
      service.updateCycle(athleteActor, 'missing', { name: 'X' }),
    ).rejects.toMatchObject({ code: 'TRAINING_CYCLE_NOT_FOUND' });

    // Foreign personal cycle -> 404 anti-enumeration
    cycleRepo.findById.mockResolvedValueOnce(
      aTrainingCycle({ organizationId: null, createdBy: 'another-user' }),
    );
    await expect(
      service.updateCycle(athleteActor, 'cyc-foreign', { name: 'X' }),
    ).rejects.toMatchObject({ code: 'TRAINING_CYCLE_NOT_FOUND' });

    // Owned personal cycle -> 200 OK
    const myCycle = aTrainingCycle({
      organizationId: null,
      createdBy: athleteActor.userId,
    });
    cycleRepo.findById.mockResolvedValueOnce(myCycle);
    const updatedPersonal = await service.updateCycle(athleteActor, myCycle.id, {
      name: 'Renombrado Personal',
    });
    expect(updatedPersonal.name).toBe('Renombrado Personal');

    // Org cycle by non-staff -> 403 SESSION_MANAGEMENT_DENIED
    const orgCycle = aTrainingCycle({ organizationId: orgId });
    cycleRepo.findById.mockResolvedValueOnce(orgCycle);
    iamFacade.isStaffOf.mockResolvedValueOnce(false);
    await expect(
      service.updateCycle(athleteActor, orgCycle.id, { name: 'X' }),
    ).rejects.toMatchObject({ code: 'SESSION_MANAGEMENT_DENIED' });

    // Org cycle by staff -> 200 OK
    cycleRepo.findById.mockResolvedValueOnce(orgCycle);
    iamFacade.isStaffOf.mockResolvedValueOnce(true);
    const updatedOrg = await service.updateCycle(coachActor, orgCycle.id, {
      name: 'Renombrado Org',
    });
    expect(updatedOrg.name).toBe('Renombrado Org');
  });
});
