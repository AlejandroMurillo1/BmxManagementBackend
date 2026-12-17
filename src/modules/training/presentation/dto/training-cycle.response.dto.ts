import { ApiProperty } from '@nestjs/swagger';
import type { TrainingCycleView } from '../../application/views/training-cycle.view';

export class TrainingCycleResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  organizationId!: string | null;

  @ApiProperty()
  name!: string;

  @ApiProperty({ example: '2026-03-01' })
  startDate!: string;

  @ApiProperty({ example: '2026-06-30' })
  endDate!: string;

  @ApiProperty({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty()
  createdBy!: string;

  @ApiProperty()
  createdAt!: string;

  static from(view: TrainingCycleView): TrainingCycleResponseDto {
    const dto = new TrainingCycleResponseDto();
    dto.id = view.id;
    dto.organizationId = view.organizationId;
    dto.name = view.name;
    dto.startDate = view.startDate;
    dto.endDate = view.endDate;
    dto.notes = view.notes;
    dto.createdBy = view.createdBy;
    dto.createdAt = view.createdAt.toISOString();
    return dto;
  }
}
