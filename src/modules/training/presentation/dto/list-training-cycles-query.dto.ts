import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class ListTrainingCyclesQueryDto {
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description:
      'Organization ID to list cycles for; omit to list personal cycles owned by the authenticated user',
  })
  @IsOptional()
  @IsUUID()
  organizationId?: string;
}
