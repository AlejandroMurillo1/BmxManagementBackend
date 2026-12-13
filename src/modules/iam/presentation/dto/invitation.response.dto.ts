import { ApiProperty } from '@nestjs/swagger';
import type {
  CreatedInvitationView,
  InvitationView,
} from '../../application/views/invitation.view';
import { InvitationStatus } from '../../domain/enums/invitation-status.enum';
import { MembershipRole } from '../../domain/enums/membership-role.enum';

export class InvitationResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  organizationId!: string;

  @ApiProperty()
  invitedEmail!: string;

  @ApiProperty({ enum: MembershipRole })
  targetRole!: MembershipRole;

  @ApiProperty({ enum: InvitationStatus })
  status!: InvitationStatus;

  @ApiProperty()
  expiresAt!: string;

  @ApiProperty()
  invitedBy!: string;

  @ApiProperty()
  createdAt!: string;

  static from(view: InvitationView): InvitationResponseDto {
    const dto = new InvitationResponseDto();
    dto.id = view.id;
    dto.organizationId = view.organizationId;
    dto.invitedEmail = view.invitedEmail;
    dto.targetRole = view.targetRole;
    dto.status = view.status;
    dto.expiresAt = view.expiresAt.toISOString();
    dto.invitedBy = view.invitedBy;
    dto.createdAt = view.createdAt.toISOString();
    return dto;
  }
}

export class CreatedInvitationResponseDto {
  @ApiProperty({ type: InvitationResponseDto })
  invitation!: InvitationResponseDto;

  @ApiProperty({ description: 'Plain invitation token shown only once' })
  token!: string;

  static from(view: CreatedInvitationView): CreatedInvitationResponseDto {
    const dto = new CreatedInvitationResponseDto();
    dto.invitation = InvitationResponseDto.from(view.invitation);
    dto.token = view.token;
    return dto;
  }
}
