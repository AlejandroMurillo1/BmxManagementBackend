import { ApiProperty } from '@nestjs/swagger';
import type { MeMembershipView, MeView } from '../../application/views/auth.view';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { OrganizationType } from '../../domain/enums/organization-type.enum';
import { AthleteProfileResponseDto } from './athlete-profile.response.dto';
import { AuthUserResponseDto } from './auth.response.dto';

export class MeMembershipResponseDto {
  @ApiProperty()
  organizationId!: string;

  @ApiProperty()
  organizationName!: string;

  @ApiProperty({ enum: OrganizationType })
  organizationType!: OrganizationType;

  @ApiProperty({ enum: MembershipRole })
  role!: MembershipRole;

  static from(view: MeMembershipView): MeMembershipResponseDto {
    const dto = new MeMembershipResponseDto();
    dto.organizationId = view.organizationId;
    dto.organizationName = view.organizationName;
    dto.organizationType = view.organizationType;
    dto.role = view.role;
    return dto;
  }
}

export class MeResponseDto {
  @ApiProperty({ type: AuthUserResponseDto })
  user!: AuthUserResponseDto;

  @ApiProperty({ type: AthleteProfileResponseDto, nullable: true })
  athleteProfile!: AthleteProfileResponseDto | null;

  @ApiProperty({ type: [MeMembershipResponseDto] })
  memberships!: MeMembershipResponseDto[];

  static from(view: MeView): MeResponseDto {
    const dto = new MeResponseDto();
    dto.user = AuthUserResponseDto.from(view.user);
    dto.athleteProfile = view.athleteProfile
      ? AthleteProfileResponseDto.from(view.athleteProfile)
      : null;
    dto.memberships = view.memberships.map((m) => MeMembershipResponseDto.from(m));
    return dto;
  }
}
