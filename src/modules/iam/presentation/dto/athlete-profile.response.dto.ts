import { ApiProperty } from '@nestjs/swagger';
import type { AthleteProfileView } from '../../application/views/athlete-profile.view';
import { Gender } from '../../domain/enums/gender.enum';

export class AthleteProfileResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  userId!: string;

  @ApiProperty({ type: String, nullable: true })
  birthDate!: string | null;

  @ApiProperty({ enum: Gender, nullable: true })
  gender!: Gender | null;

  @ApiProperty({ type: String, nullable: true })
  category!: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;

  static from(view: AthleteProfileView): AthleteProfileResponseDto {
    const dto = new AthleteProfileResponseDto();
    dto.id = view.id;
    dto.userId = view.userId;
    dto.birthDate = view.birthDate;
    dto.gender = view.gender;
    dto.category = view.category;
    dto.createdAt = view.createdAt.toISOString();
    dto.updatedAt = view.updatedAt.toISOString();
    return dto;
  }
}
