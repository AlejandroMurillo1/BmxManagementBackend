import { MembershipRole } from '../enums/membership-role.enum';
import { RolePolicyService } from './role-policy.service';

describe('RolePolicyService', () => {
  const policy = new RolePolicyService();

  it('[IAM-POL-01] should allow PRESIDENT to invite and revoke ATHLETE, COACH and PRESIDENT', () => {
    for (const target of [
      MembershipRole.ATHLETE,
      MembershipRole.COACH,
      MembershipRole.PRESIDENT,
    ]) {
      expect(policy.canInvite([MembershipRole.PRESIDENT], target)).toBe(true);
      expect(policy.canRevoke([MembershipRole.PRESIDENT], target)).toBe(true);
    }
  });

  it('[IAM-POL-02] should allow COACH to invite and revoke ATHLETE', () => {
    expect(policy.canInvite([MembershipRole.COACH], MembershipRole.ATHLETE)).toBe(true);
    expect(policy.canRevoke([MembershipRole.COACH], MembershipRole.ATHLETE)).toBe(true);
  });

  it('[IAM-POL-03] should deny COACH from inviting or revoking COACH or PRESIDENT', () => {
    for (const target of [MembershipRole.COACH, MembershipRole.PRESIDENT]) {
      expect(policy.canInvite([MembershipRole.COACH], target)).toBe(false);
      expect(policy.canRevoke([MembershipRole.COACH], target)).toBe(false);
    }
  });

  it('[IAM-POL-04] should deny ATHLETE from inviting or revoking any role', () => {
    for (const target of [
      MembershipRole.ATHLETE,
      MembershipRole.COACH,
      MembershipRole.PRESIDENT,
    ]) {
      expect(policy.canInvite([MembershipRole.ATHLETE], target)).toBe(false);
      expect(policy.canRevoke([MembershipRole.ATHLETE], target)).toBe(false);
    }
  });

  it('[IAM-POL-05] should deny empty role list from inviting or revoking any role', () => {
    expect(policy.canInvite([], MembershipRole.ATHLETE)).toBe(false);
    expect(policy.canRevoke([], MembershipRole.ATHLETE)).toBe(false);
    expect(policy.isStaff([])).toBe(false);
  });

  it('[IAM-POL-06] should evaluate union of multi-role actor [ATHLETE, COACH] properly', () => {
    expect(
      policy.canInvite([MembershipRole.ATHLETE, MembershipRole.COACH], MembershipRole.ATHLETE),
    ).toBe(true);
    expect(
      policy.canRevoke([MembershipRole.ATHLETE, MembershipRole.COACH], MembershipRole.COACH),
    ).toBe(false);
  });

  it('[IAM-POL-07] should identify staff roles (COACH or PRESIDENT) accurately', () => {
    expect(policy.isStaff([MembershipRole.ATHLETE])).toBe(false);
    expect(policy.isStaff([MembershipRole.COACH])).toBe(true);
    expect(policy.isStaff([MembershipRole.PRESIDENT])).toBe(true);
  });
});
