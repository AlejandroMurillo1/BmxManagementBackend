import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { TrainingCycle } from './training-cycle.entity';

describe('TrainingCycle entity', () => {
  const clock = new FixedClock('2026-03-01T10:00:00.000Z');
  const orgId = '550e8400-e29b-41d4-a716-446655440001';
  const userId = '550e8400-e29b-41d4-a716-446655440002';

  it('[TR-CYC-01] should create organization cycle (isPersonal=false) and personal cycle (isPersonal=true) and round-trip via restore', () => {
    const orgCycle = TrainingCycle.create(
      {
        organizationId: orgId,
        name: '  Macrociclo Copa Nacional  ',
        startDate: '2026-03-01',
        endDate: '2026-06-30',
        notes: '  Preparación específica  ',
        createdBy: userId,
      },
      clock,
    );

    expect(orgCycle.id).toBeDefined();
    expect(orgCycle.organizationId).toBe(orgId);
    expect(orgCycle.isPersonal()).toBe(false);
    expect(orgCycle.name).toBe('Macrociclo Copa Nacional');
    expect(orgCycle.startDate).toBe('2026-03-01');
    expect(orgCycle.endDate).toBe('2026-06-30');
    expect(orgCycle.notes).toBe('Preparación específica');
    expect(orgCycle.createdBy).toBe(userId);
    expect(orgCycle.createdAt.toISOString()).toBe('2026-03-01T10:00:00.000Z');
    expect(TrainingCycle.restore(orgCycle.toSnapshot()).toSnapshot()).toEqual(
      orgCycle.toSnapshot(),
    );

    const personalCycle = TrainingCycle.create(
      {
        organizationId: null,
        name: 'Mesociclo Fuerza',
        startDate: '2026-03-01',
        endDate: '2026-03-31',
        notes: '   ',
        createdBy: userId,
      },
      clock,
    );

    expect(personalCycle.organizationId).toBeNull();
    expect(personalCycle.isPersonal()).toBe(true);
    expect(personalCycle.notes).toBeNull();
  });

  it('[TR-CYC-02] should accept single-day cycle where startDate === endDate and support atomic partial update', () => {
    const cycle = TrainingCycle.create(
      {
        organizationId: null,
        name: 'Microciclo Test',
        startDate: '2026-03-15',
        endDate: '2026-03-15',
        createdBy: userId,
      },
      clock,
    );

    expect(cycle.startDate).toBe('2026-03-15');
    expect(cycle.endDate).toBe('2026-03-15');

    cycle.update({
      name: 'Microciclo Extendido',
      endDate: '2026-03-22',
      notes: 'Ajustado',
    });

    expect(cycle.name).toBe('Microciclo Extendido');
    expect(cycle.endDate).toBe('2026-03-22');
    expect(cycle.notes).toBe('Ajustado');

    cycle.update({ notes: null });
    expect(cycle.notes).toBeNull();
  });

  it('[TR-CYC-03] should reject endDate < startDate on create and update with INVALID_CYCLE_DATES', () => {
    expect(() =>
      TrainingCycle.create(
        {
          organizationId: orgId,
          name: 'Inverted Dates',
          startDate: '2026-04-10',
          endDate: '2026-04-09',
          createdBy: userId,
        },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_CYCLE_DATES' }));

    const valid = TrainingCycle.create(
      {
        organizationId: orgId,
        name: 'Valid Cycle',
        startDate: '2026-04-10',
        endDate: '2026-04-20',
        createdBy: userId,
      },
      clock,
    );

    expect(() => valid.update({ endDate: '2026-04-01' })).toThrow(
      expect.objectContaining({ code: 'INVALID_CYCLE_DATES' }),
    );
    expect(valid.endDate).toBe('2026-04-20');
  });

  it('[TR-CYC-04] should reject blank/overlong name, blank createdBy or invalid ISO calendar dates with INVALID_CYCLE', () => {
    const base = {
      organizationId: orgId,
      name: 'Valid',
      startDate: '2026-03-01',
      endDate: '2026-03-31',
      createdBy: userId,
    };

    expect(() => TrainingCycle.create({ ...base, name: '   ' }, clock)).toThrow(
      expect.objectContaining({
        code: 'INVALID_CYCLE',
        details: { field: 'name' },
      }),
    );

    expect(() =>
      TrainingCycle.create({ ...base, name: 'x'.repeat(121) }, clock),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_CYCLE',
        details: { field: 'name' },
      }),
    );

    expect(() => TrainingCycle.create({ ...base, createdBy: '  ' }, clock)).toThrow(
      expect.objectContaining({
        code: 'INVALID_CYCLE',
        details: { field: 'createdBy' },
      }),
    );

    expect(() =>
      TrainingCycle.create({ ...base, startDate: '2026-02-30' }, clock),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_CYCLE',
        details: { field: 'startDate' },
      }),
    );

    expect(() =>
      TrainingCycle.create({ ...base, endDate: 'not-a-date' }, clock),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_CYCLE',
        details: { field: 'endDate' },
      }),
    );
  });
});
