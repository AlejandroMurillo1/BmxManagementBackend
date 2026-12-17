import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { ActualAttendanceStatus } from '../../domain/enums/actual-attendance-status.enum';

export class ConfirmAttendanceItemDto {
  @ApiProperty({ type: String, format: 'uuid' })
  @IsUUID()
  athleteId!: string;

  @ApiProperty({ enum: ActualAttendanceStatus, example: ActualAttendanceStatus.PRESENT })
  @IsEnum(ActualAttendanceStatus)
  actualStatus!: ActualAttendanceStatus;
}

export class ConfirmAttendancesDto {
  @ApiProperty({ type: [ConfirmAttendanceItemDto], minItems: 1, maxItems: 200 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique((item: ConfirmAttendanceItemDto) => item?.athleteId, {
    message: 'items must not contain duplicate athleteId entries',
  })
  @ValidateNested({ each: true })
  @Type(() => ConfirmAttendanceItemDto)
  items!: ConfirmAttendanceItemDto[];
}
