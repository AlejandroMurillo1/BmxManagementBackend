import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class ListTestTypesQueryDto {
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description:
      'Optional organizationId to include organization-specific test types alongside system defaults',
  })
  @IsOptional()
  @IsUUID()
  organizationId?: string;
}
