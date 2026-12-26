import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { MembershipRole } from '../enums/membership-role.enum';
import { MembershipStatus } from '../enums/membership-status.enum';
import { OrganizationMembership } from './organization-membership.entity';

describe('OrganizationMembership entity', () => {
  const userId = '550e8400-e29b-41d4-a716-446655440001';
  const organizationId = '550e8400-e29b-41d4-a716-446655440002';
  const staffId = '550e8400-e29b-41d4-a716-446655440003';

  it('[IAM-MEM-01] should create membership with ACTIVE status, joinedAt=now and updatedBy=null', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const m = OrganizationMembership.create(
      { userId, organizationId, role: MembershipRole.ATHLETE },
      clock,
    );

    expect(m.status).toBe(MembershipStatus.ACTIVE);
    expect(m.isActive()).toBe(true);
    expect(m.joinedAt).toEqual(clock.now());
    expect(m.updatedBy).toBeNull();
    expect(m.role).toBe(MembershipRole.ATHLETE);
    expect(OrganizationMembership.restore(m.toSnapshot()).toSnapshot()).toEqual(m.toSnapshot());
  });

  it('[IAM-MEM-02] should transition ACTIVE -> REVOKED and record updatedBy', () => {
    const clock = new FixedClock();
    const m = OrganizationMembership.create(
      { userId, organizationId, role: MembershipRole.ATHLETE },
      clock,
    );

    m.revoke(staffId);

    expect(m.status).toBe(MembershipStatus.REVOKED);
    expect(m.isActive()).toBe(false);
    expect(m.updatedBy).toBe(staffId);
  });

  it('[IAM-MEM-03] should transition ACTIVE -> LEFT and record updatedBy', () => {
    const clock = new FixedClock();
    const m = OrganizationMembership.create(
      { userId, organizationId, role: MembershipRole.COACH },
      clock,
    );

    m.leave(userId);

    expect(m.status).toBe(MembershipStatus.LEFT);
    expect(m.isActive()).toBe(false);
    expect(m.updatedBy).toBe(userId);
  });

  it('[IAM-MEM-04] should reactivate from REVOKED and from LEFT updating joinedAt and updatedBy', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const fromRevoked = OrganizationMembership.create(
      { userId, organizationId, role: MembershipRole.ATHLETE },
      clock,
    );
    fromRevoked.revoke(staffId);

    const fromLeft = OrganizationMembership.create(
      { userId, organizationId, role: MembershipRole.COACH },
      clock,
    );
    fromLeft.leave(userId);

    clock.advanceMs(3_600_000);
    fromRevoked.reactivate(staffId, clock);
    fromLeft.reactivate(staffId, clock);

    expect(fromRevoked.status).toBe(MembershipStatus.ACTIVE);
    expect(fromRevoked.joinedAt.toISOString()).toBe('2026-01-15T13:00:00.000Z');
    expect(fromRevoked.updatedBy).toBe(staffId);

    expect(fromLeft.status).toBe(MembershipStatus.ACTIVE);
    expect(fromLeft.joinedAt.toISOString()).toBe('2026-01-15T13:00:00.000Z');
  });

  it('[IAM-MEM-05] should reject revoke() or leave() when status is REVOKED or LEFT with MEMBERSHIP_NOT_ACTIVE', () => {
    const clock = new FixedClock();
    const revoked = OrganizationMembership.create(
      { userId, organizationId, role: MembershipRole.ATHLETE },
      clock,
    );
    revoked.revoke(staffId);

    const left = OrganizationMembership.create(
      { userId, organizationId, role: MembershipRole.ATHLETE },
      clock,
    );
    left.leave(userId);

    expect(() => revoked.revoke(staffId)).toThrow(
      expect.objectContaining({ code: 'MEMBERSHIP_NOT_ACTIVE' }),
    );
    expect(() => revoked.leave(userId)).toThrow(
      expect.objectContaining({ code: 'MEMBERSHIP_NOT_ACTIVE' }),
    );
    expect(() => left.revoke(staffId)).toThrow(
      expect.objectContaining({ code: 'MEMBERSHIP_NOT_ACTIVE' }),
    );
    expect(() => left.leave(userId)).toThrow(
      expect.objectContaining({ code: 'MEMBERSHIP_NOT_ACTIVE' }),
    );
  });

  it('[IAM-MEM-06] should reject reactivate() when already ACTIVE with ALREADY_MEMBER', () => {
    const clock = new FixedClock();
    const active = OrganizationMembership.create(
      { userId, organizationId, role: MembershipRole.ATHLETE },
      clock,
    );

    expect(() => active.reactivate(staffId, clock)).toThrow(
      expect.objectContaining({ code: 'ALREADY_MEMBER' }),
    );
  });
});
