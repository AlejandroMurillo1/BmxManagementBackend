import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { BikeSetupView } from '../../application/views/bike-setup.view';
import { WheelClass } from '../../domain/enums/wheel-class.enum';
import { ComputedGearingResponseDto } from './computed-gearing.response.dto';

export class BikeSetupResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  athleteId!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: WheelClass })
  wheelClass!: WheelClass;

  @ApiPropertyOptional({ type: String, nullable: true })
  frame!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  frameSize!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  handlebar!: string | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  handlebarRiseIn!: number | null;

  @ApiProperty({ type: Number })
  crankLengthMm!: number;

  @ApiProperty({ type: Number })
  chainringTeeth!: number;

  @ApiProperty({ type: Number })
  rearCogTeeth!: number;

  @ApiProperty()
  rearTireId!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  frontTireId!: string | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  defaultPsiFront!: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  defaultPsiRear!: number | null;

  @ApiProperty()
  isPrimary!: boolean;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty({ type: ComputedGearingResponseDto })
  computedGearing!: ComputedGearingResponseDto;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;

  static from(view: BikeSetupView): BikeSetupResponseDto {
    const dto = new BikeSetupResponseDto();
    dto.id = view.id;
    dto.athleteId = view.athleteId;
    dto.name = view.name;
    dto.wheelClass = view.wheelClass;
    dto.frame = view.frame;
    dto.frameSize = view.frameSize;
    dto.handlebar = view.handlebar;
    dto.handlebarRiseIn = view.handlebarRiseIn;
    dto.crankLengthMm = view.crankLengthMm;
    dto.chainringTeeth = view.chainringTeeth;
    dto.rearCogTeeth = view.rearCogTeeth;
    dto.rearTireId = view.rearTireId;
    dto.frontTireId = view.frontTireId;
    dto.defaultPsiFront = view.defaultPsiFront;
    dto.defaultPsiRear = view.defaultPsiRear;
    dto.isPrimary = view.isPrimary;
    dto.isActive = view.isActive;
    dto.computedGearing = ComputedGearingResponseDto.from(view.computedGearing);
    dto.createdAt = view.createdAt.toISOString();
    dto.updatedAt = view.updatedAt.toISOString();
    return dto;
  }
}
