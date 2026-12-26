import { ApiProperty } from '@nestjs/swagger';
import type { TireSpecView } from '../../application/views/tire-spec.view';

export class TireSpecResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  brand!: string;

  @ApiProperty()
  model!: string;

  @ApiProperty()
  sizeLabel!: string;

  @ApiProperty({ type: Number })
  effectiveCircumferenceMm!: number;

  @ApiProperty({ type: Number })
  effectiveDiameterIn!: number;

  @ApiProperty()
  isSystemDefault!: boolean;

  static from(view: TireSpecView): TireSpecResponseDto {
    const dto = new TireSpecResponseDto();
    dto.id = view.id;
    dto.brand = view.brand;
    dto.model = view.model;
    dto.sizeLabel = view.sizeLabel;
    dto.effectiveCircumferenceMm = view.effectiveCircumferenceMm;
    dto.effectiveDiameterIn = view.effectiveDiameterIn;
    dto.isSystemDefault = view.isSystemDefault;
    return dto;
  }
}
