import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { InvitationStatus } from '../enums/invitation-status.enum';
import { MembershipRole } from '../enums/membership-role.enum';
import { Invitation } from './invitation.entity';

describe('Invitation entity', () => {
  const organizationId = '550e8400-e29b-41d4-a716-446655440001';
  const invitedBy = '550e8400-e29b-41d4-a716-446655440002';
  const validTokenHash = 'a'.repeat(64);

  it('[IAM-INV-01] should create PENDING invitation with lowercase email and expiresAt = now + ttlDays', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const inv = Invitation.create(
      {
        organizationId,
        invitedEmail: '  Rider@BMX.co ',
        targetRole: MembershipRole.ATHLETE,
        tokenHash: validTokenHash,
        invitedBy,
        ttlDays: 7,
      },
      clock,
    );

    expect(inv.status).toBe(InvitationStatus.PENDING);
    expect(inv.invitedEmail).toBe('rider@bmx.co');
    expect(inv.expiresAt.toISOString()).toBe('2026-01-22T12:00:00.000Z');
    expect(inv.token).toBe(validTokenHash);
    expect(Invitation.restore(inv.toSnapshot()).toSnapshot()).toEqual(inv.toSnapshot());
  });

  it('[IAM-INV-02] should accept invitation when acceptingEmail matches case-insensitively before expiration', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const inv = Invitation.create(
      {
        organizationId,
        invitedEmail: 'x@mail.com',
        targetRole: MembershipRole.COACH,
        tokenHash: validTokenHash,
        invitedBy,
        ttlDays: 7,
      },
      clock,
    );

    inv.accept('  X@mail.com ', new Date('2026-01-20T00:00:00.000Z'));

    expect(inv.status).toBe(InvitationStatus.ACCEPTED);
  });

  it('[IAM-INV-03] should treat now === expiresAt as expired (inclusive boundary)', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const inv = Invitation.create(
      {
        organizationId,
        invitedEmail: 'x@mail.com',
        targetRole: MembershipRole.ATHLETE,
        tokenHash: validTokenHash,
        invitedBy,
        ttlDays: 7,
      },
      clock,
    );

    expect(inv.isExpired(new Date('2026-01-22T11:59:59.999Z'))).toBe(false);
    expect(inv.isExpired(new Date('2026-01-22T12:00:00.000Z'))).toBe(true);
  });

  it('[IAM-INV-04] should transition status to EXPIRED and throw INVITATION_EXPIRED when accepting an expired invitation', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const inv = Invitation.create(
      {
        organizationId,
        invitedEmail: 'x@mail.com',
        targetRole: MembershipRole.ATHLETE,
        tokenHash: validTokenHash,
        invitedBy,
        ttlDays: 7,
      },
      clock,
    );

    expect(() => inv.accept('x@mail.com', new Date('2026-01-22T12:00:00.000Z'))).toThrow(
      expect.objectContaining({ code: 'INVITATION_EXPIRED' }),
    );
    expect(inv.status).toBe(InvitationStatus.EXPIRED);
  });

  it('[IAM-INV-05] should throw INVITATION_NOT_PENDING when accepting ACCEPTED, REVOKED or EXPIRED invitations', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');

    const accepted = Invitation.create(
      {
        organizationId,
        invitedEmail: 'a@b.co',
        targetRole: MembershipRole.ATHLETE,
        tokenHash: validTokenHash,
        invitedBy,
        ttlDays: 7,
      },
      clock,
    );
    accepted.accept('a@b.co', clock.now());

    const revoked = Invitation.create(
      {
        organizationId,
        invitedEmail: 'a@b.co',
        targetRole: MembershipRole.ATHLETE,
        tokenHash: validTokenHash,
        invitedBy,
        ttlDays: 7,
      },
      clock,
    );
    revoked.revoke();

    const expired = Invitation.create(
      {
        organizationId,
        invitedEmail: 'a@b.co',
        targetRole: MembershipRole.ATHLETE,
        tokenHash: validTokenHash,
        invitedBy,
        ttlDays: 7,
      },
      clock,
    );
    expired.markExpired();

    for (const inv of [accepted, revoked, expired]) {
      expect(() => inv.accept('a@b.co', clock.now())).toThrow(
        expect.objectContaining({ code: 'INVITATION_NOT_PENDING' }),
      );
    }
  });

  it('[IAM-INV-06] should throw INVITATION_EMAIL_MISMATCH and keep status PENDING when acceptingEmail differs', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const inv = Invitation.create(
      {
        organizationId,
        invitedEmail: 'target@bmx.co',
        targetRole: MembershipRole.ATHLETE,
        tokenHash: validTokenHash,
        invitedBy,
        ttlDays: 7,
      },
      clock,
    );

    expect(() => inv.accept('impostor@bmx.co', clock.now())).toThrow(
      expect.objectContaining({ code: 'INVITATION_EMAIL_MISMATCH' }),
    );
    expect(inv.status).toBe(InvitationStatus.PENDING);
  });

  it('[IAM-INV-07] should revoke PENDING invitation and reject revoking non-PENDING invitation', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const inv = Invitation.create(
      {
        organizationId,
        invitedEmail: 'a@b.co',
        targetRole: MembershipRole.ATHLETE,
        tokenHash: validTokenHash,
        invitedBy,
        ttlDays: 7,
      },
      clock,
    );
    inv.accept('a@b.co', clock.now());

    expect(() => inv.revoke()).toThrow(
      expect.objectContaining({ code: 'INVITATION_NOT_PENDING' }),
    );
  });

  it('[IAM-INV-08] should decline PENDING invitation for matching email and reject expired, mismatched or non-PENDING', () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const inv = Invitation.create(
      {
        organizationId,
        invitedEmail: 'rider@bmx.co',
        targetRole: MembershipRole.ATHLETE,
        tokenHash: validTokenHash,
        invitedBy,
        ttlDays: 7,
      },
      clock,
    );

    expect(() => inv.decline('other@bmx.co', clock.now())).toThrow(
      expect.objectContaining({ code: 'INVITATION_EMAIL_MISMATCH' }),
    );
    expect(inv.status).toBe(InvitationStatus.PENDING);

    inv.decline('  Rider@BMX.co ', new Date('2026-01-16T00:00:00.000Z'));
    expect(inv.status).toBe(InvitationStatus.DECLINED);

    expect(() => inv.decline('rider@bmx.co', clock.now())).toThrow(
      expect.objectContaining({ code: 'INVITATION_NOT_PENDING' }),
    );

    const expiredInv = Invitation.create(
      {
        organizationId,
        invitedEmail: 'rider@bmx.co',
        targetRole: MembershipRole.ATHLETE,
        tokenHash: validTokenHash,
        invitedBy,
        ttlDays: 7,
      },
      clock,
    );
    expect(() =>
      expiredInv.decline('rider@bmx.co', new Date('2026-01-22T12:00:00.000Z')),
    ).toThrow(expect.objectContaining({ code: 'INVITATION_EXPIRED' }));
    expect(expiredInv.status).toBe(InvitationStatus.EXPIRED);
  });
});
