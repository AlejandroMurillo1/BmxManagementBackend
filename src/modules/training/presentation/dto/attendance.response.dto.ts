import { ApiProperty } from '@nestjs/swagger';
import type { AttendanceView } from '../../application/views/attendance.view';
import { ActualAttendanceStatus } from '../../domain/enums/actual-attendance-status.enum';
import { RsvpStatus } from '../../domain/enums/rsvp-status.enum';

export class AttendanceResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  sessionId!: string;

  @ApiProperty()
  athleteId!: string;

  @ApiProperty({ enum: RsvpStatus })
  rsvpStatus!: RsvpStatus;

  @ApiProperty({ type: String, nullable: true })
  rsvpAt!: string | null;

  @ApiProperty({ enum: ActualAttendanceStatus, nullable: true })
  actualStatus!: ActualAttendanceStatus | null;

  @ApiProperty({ type: Number, nullable: true })
  rpeFatigue!: number | null;

  @ApiProperty({ type: String, nullable: true })
  athleteNotes!: string | null;

  @ApiProperty({ type: String, nullable: true })
  confirmedBy!: string | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Derived session training load (sRPE = rpeFatigue * durationMinutes)',
  })
  srpe!: number | null;

  @ApiProperty()
  updatedAt!: string;

  static from(view: AttendanceView): AttendanceResponseDto {
    const dto = new AttendanceResponseDto();
    dto.id = view.id;
    dto.sessionId = view.sessionId;
    dto.athleteId = view.athleteId;
    dto.rsvpStatus = view.rsvpStatus;
    dto.rsvpAt = view.rsvpAt ? view.rsvpAt.toISOString() : null;
    dto.actualStatus = view.actualStatus;
    dto.rpeFatigue = view.rpeFatigue;
    dto.athleteNotes = view.athleteNotes;
    dto.confirmedBy = view.confirmedBy;
    dto.srpe = view.srpe;
    dto.updatedAt = view.updatedAt.toISOString();
    return dto;
  }
}
