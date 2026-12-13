import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { CreateInvitationDto } from './create-invitation.dto';

describe('CreateInvitationDto', () => {
  it('should accept valid email and targetRole normalizing email to lowercase', async () => {
    const dto = plainToInstance(CreateInvitationDto, {
      invitedEmail: '  Invitee@BMX.co ',
      targetRole: MembershipRole.ATHLETE,
    });
    const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
    expect(errors).toHaveLength(0);
    expect(dto.invitedEmail).toBe('invitee@bmx.co');
  });

  it('[IAM-DTO-07] should reject invalid targetRole="ADMIN" or invalid email', async () => {
    const dto = plainToInstance(CreateInvitationDto, {
      invitedEmail: 'bad-email',
      targetRole: 'ADMIN',
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['invitedEmail', 'targetRole']),
    );
  });
});
