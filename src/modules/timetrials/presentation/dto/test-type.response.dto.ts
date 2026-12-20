import { ApiProperty } from '@nestjs/swagger';
import type { TestTypeView } from '../../application/views/test-type.view';
import { TestTypeCategory } from '../../domain/enums/test-type-category.enum';

export class TestTypeResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  organizationId!: string | null;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: TestTypeCategory })
  category!: TestTypeCategory;

  @ApiProperty({ type: Number, nullable: true })
  distanceMeters!: number | null;

  @ApiProperty({ type: Boolean })
  isSystemDefault!: boolean;

  static from(view: TestTypeView): TestTypeResponseDto {
    const dto = new TestTypeResponseDto();
    dto.id = view.id;
    dto.organizationId = view.organizationId;
    dto.name = view.name;
    dto.category = view.category;
    dto.distanceMeters = view.distanceMeters;
    dto.isSystemDefault = view.isSystemDefault;
    return dto;
  }
}
