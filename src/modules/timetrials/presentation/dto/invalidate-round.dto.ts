import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { Equals, IsBoolean, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class InvalidateRoundDto {
  @ApiProperty({
    type: Boolean,
    example: false,
    description: 'Must be false to transition a valid round to invalidated state',
  })
  @IsBoolean()
  @Equals(false, { message: 'isValid must be false when invalidating a round' })
  isValid!: false;

  @ApiProperty({
    type: String,
    maxLength: 255,
    example: 'Caída en peralte 2',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  invalidationReason!: string;
}
