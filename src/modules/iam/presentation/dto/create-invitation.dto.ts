import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, MaxLength } from 'class-validator';
import { MembershipRole } from '../../domain/enums/membership-role.enum';

export class CreateInvitationDto {
  @ApiProperty({ example: 'athlete@bmx.co', maxLength: 254 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  invitedEmail!: string;

  @ApiProperty({ enum: MembershipRole })
  @IsEnum(MembershipRole)
  targetRole!: MembershipRole;
}
