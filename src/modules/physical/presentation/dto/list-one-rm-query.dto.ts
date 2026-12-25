import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, IsUUID, Matches } from 'class-validator';
import { PaginationQueryDto } from '../../../../shared/presentation/dto/pagination-query.dto';

const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class ListOneRmQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @IsUUID()
  exerciseId?: string;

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

  @ApiPropertyOptional({ type: Boolean, default: false })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return value;
  })
  @IsBoolean()
  verifiedOnly?: boolean;
}
