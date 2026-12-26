import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { OrganizationType } from '../enums/organization-type.enum';
import { Organization } from './organization.entity';

describe('Organization entity', () => {
  const createdBy = '550e8400-e29b-41d4-a716-446655440001';

  it('[IAM-ORG-01] should create active CLUB or SELECTION organization with trimmed fields', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const club = Organization.create(
      {
        name: '  Club BMX Antioquia  ',
        type: OrganizationType.CLUB,
        city: '  Medellín ',
        createdBy,
      },
      clock,
    );
    const selection = Organization.create(
      {
        name: 'Selección Colombia BMX',
        type: OrganizationType.SELECTION,
        createdBy,
      },
      clock,
    );

    expect(club.name).toBe('Club BMX Antioquia');
    expect(club.type).toBe(OrganizationType.CLUB);
    expect(club.city).toBe('Medellín');
    expect(club.isActive).toBe(true);
    expect(club.createdBy).toBe(createdBy);
    expect(club.createdAt).toEqual(clock.now());

    expect(selection.type).toBe(OrganizationType.SELECTION);
    expect(selection.city).toBeNull();
    expect(Organization.restore(club.toSnapshot()).toSnapshot()).toEqual(club.toSnapshot());
  });

  it('[IAM-ORG-02] should accept boundary organization names of 2 and 120 chars', () => {
    const clock = new FixedClock();
    const minOrg = Organization.create(
      { name: 'AB', type: OrganizationType.CLUB, city: '   ', createdBy },
      clock,
    );
    const maxOrg = Organization.create(
      { name: 'X'.repeat(120), type: OrganizationType.SELECTION, createdBy },
      clock,
    );

    expect(minOrg.name).toBe('AB');
    expect(minOrg.city).toBeNull();
    expect(maxOrg.name).toHaveLength(120);
  });

  it('[IAM-ORG-03] should reject names of 1 or >120 chars or city >100 chars with INVALID_NAME', () => {
    const clock = new FixedClock();

    expect(() =>
      Organization.create({ name: 'A', type: OrganizationType.CLUB, createdBy }, clock),
    ).toThrow(expect.objectContaining({ code: 'INVALID_NAME' }));

    expect(() =>
      Organization.create(
        { name: 'X'.repeat(121), type: OrganizationType.CLUB, createdBy },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_NAME' }));

    expect(() =>
      Organization.create(
        { name: 'Valid Club', type: OrganizationType.CLUB, city: 'C'.repeat(101), createdBy },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_NAME' }));
  });
});
