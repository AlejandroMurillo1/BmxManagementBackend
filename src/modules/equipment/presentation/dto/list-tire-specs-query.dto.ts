import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ListTireSpecsQueryDto {
  @ApiPropertyOptional({ type: String, maxLength: 20, example: '20 x 1.75' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  sizeLabel?: string;
}
