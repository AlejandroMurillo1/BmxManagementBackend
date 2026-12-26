import { ApiProperty } from '@nestjs/swagger';
import type { Paginated } from '../../../../shared/application/paginated';
import type { MemberView, MembershipView } from '../../application/views/membership.view';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { MembershipStatus } from '../../domain/enums/membership-status.enum';

export class MembershipResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  userId!: string;

  @ApiProperty()
  organizationId!: string;

  @ApiProperty({ enum: MembershipRole })
  role!: MembershipRole;

  @ApiProperty({ enum: MembershipStatus })
  status!: MembershipStatus;

  @ApiProperty()
  joinedAt!: string;

  @ApiProperty({ type: String, nullable: true })
  updatedBy!: string | null;

  static from(view: MembershipView): MembershipResponseDto {
    const dto = new MembershipResponseDto();
    dto.id = view.id;
    dto.userId = view.userId;
    dto.organizationId = view.organizationId;
    dto.role = view.role;
    dto.status = view.status;
    dto.joinedAt = view.joinedAt.toISOString();
    dto.updatedBy = view.updatedBy;
    return dto;
  }
}

export class MemberResponseDto {
  @ApiProperty()
  membershipId!: string;

  @ApiProperty()
  userId!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  @ApiProperty({ type: String, nullable: true })
  athleteProfileId!: string | null;

  @ApiProperty({ enum: MembershipRole })
  role!: MembershipRole;

  @ApiProperty({ enum: MembershipStatus })
  status!: MembershipStatus;

  @ApiProperty()
  joinedAt!: string;

  static from(view: MemberView): MemberResponseDto {
    const dto = new MemberResponseDto();
    dto.membershipId = view.membershipId;
    dto.userId = view.userId;
    dto.email = view.email;
    dto.firstName = view.firstName;
    dto.lastName = view.lastName;
    dto.athleteProfileId = view.athleteProfileId;
    dto.role = view.role;
    dto.status = view.status;
    dto.joinedAt = view.joinedAt.toISOString();
    return dto;
  }

  static fromPage(page: Paginated<MemberView>): Paginated<MemberResponseDto> {
    return {
      items: page.items.map((item) => MemberResponseDto.from(item)),
      total: page.total,
      limit: page.limit,
      offset: page.offset,
    };
  }
}
