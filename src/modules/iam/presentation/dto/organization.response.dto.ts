import { ApiProperty } from '@nestjs/swagger';
import type {
  OrganizationView,
  UserOrganizationView,
} from '../../application/views/organization.view';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { OrganizationType } from '../../domain/enums/organization-type.enum';

export class OrganizationResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: OrganizationType })
  type!: OrganizationType;

  @ApiProperty({ type: String, nullable: true })
  city!: string | null;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty()
  createdBy!: string;

  @ApiProperty()
  createdAt!: string;

  static from(view: OrganizationView): OrganizationResponseDto {
    const dto = new OrganizationResponseDto();
    dto.id = view.id;
    dto.name = view.name;
    dto.type = view.type;
    dto.city = view.city;
    dto.isActive = view.isActive;
    dto.createdBy = view.createdBy;
    dto.createdAt = view.createdAt.toISOString();
    return dto;
  }
}

export class UserOrganizationResponseDto {
  @ApiProperty({ type: OrganizationResponseDto })
  organization!: OrganizationResponseDto;

  @ApiProperty({ enum: MembershipRole, isArray: true })
  roles!: MembershipRole[];

  static from(view: UserOrganizationView): UserOrganizationResponseDto {
    const dto = new UserOrganizationResponseDto();
    dto.organization = OrganizationResponseDto.from(view.organization);
    dto.roles = view.roles;
    return dto;
  }
}
