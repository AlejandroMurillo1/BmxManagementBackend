import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class ReportFatigueDto {
  @ApiProperty({
    type: Number,
    minimum: 1,
    maximum: 10,
    example: 7,
    description: 'Borg CR10 perceived exertion score (integer 1..10)',
  })
  @IsInt()
  @Min(1)
  @Max(10)
  rpeFatigue!: number;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  athleteNotes?: string | null;
}
