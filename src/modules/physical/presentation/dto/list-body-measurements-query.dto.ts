import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches } from 'class-validator';
import { PaginationQueryDto } from '../../../../shared/presentation/dto/pagination-query.dto';

const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class ListBodyMeasurementsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ type: String, format: 'date', example: '2026-01-01' })
  @IsOptional()
  @IsString()
  @Matches(CALENDAR_DATE_PATTERN, { message: 'from must follow YYYY-MM-DD format' })
  from?: string;

  @ApiPropertyOptional({ type: String, format: 'date', example: '2026-04-15' })
  @IsOptional()
  @IsString()
  @Matches(CALENDAR_DATE_PATTERN, { message: 'to must follow YYYY-MM-DD format' })
  to?: string;
}
