import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { RsvpStatus } from '../../domain/enums/rsvp-status.enum';

const ALLOWED_RSVP_CHOICES = [RsvpStatus.GOING, RsvpStatus.NOT_GOING] as const;

export class SubmitRsvpDto {
  @ApiProperty({
    enum: ALLOWED_RSVP_CHOICES,
    example: RsvpStatus.GOING,
    description: 'Pre-session attendance intention submitted by the athlete',
  })
  @IsIn(ALLOWED_RSVP_CHOICES)
  rsvpStatus!: RsvpStatus.GOING | RsvpStatus.NOT_GOING;
}
