import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ActualAttendanceStatus } from '../../domain/enums/actual-attendance-status.enum';
import { RsvpStatus } from '../../domain/enums/rsvp-status.enum';
import { ConfirmAttendancesDto } from './confirm-attendances.dto';
import { SubmitRsvpDto } from './rsvp.dto';

const ATHLETE_1 = '550e8400-e29b-41d4-a716-446655440011';
const ATHLETE_2 = '550e8400-e29b-41d4-a716-446655440012';

describe('ConfirmAttendancesDto & SubmitRsvpDto', () => {
  it('should accept valid batch attendance confirmation and valid GOING/NOT_GOING RSVP', async () => {
    const validBatch = plainToInstance(ConfirmAttendancesDto, {
      items: [
        { athleteId: ATHLETE_1, actualStatus: ActualAttendanceStatus.PRESENT },
        { athleteId: ATHLETE_2, actualStatus: ActualAttendanceStatus.EXCUSED },
      ],
    });
    expect(
      await validate(validBatch, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);

    for (const status of [RsvpStatus.GOING, RsvpStatus.NOT_GOING]) {
      const validRsvp = plainToInstance(SubmitRsvpDto, { rsvpStatus: status });
      expect(await validate(validRsvp)).toHaveLength(0);
    }

    const pendingRsvp = plainToInstance(SubmitRsvpDto, {
      rsvpStatus: RsvpStatus.PENDING,
    });
    expect(await validate(pendingRsvp)).toHaveLength(1);
  });

  it('[TR-DTO-03] should reject empty items ([]), > 200 items, duplicate athleteId or invalid item fields', async () => {
    const emptyBatch = plainToInstance(ConfirmAttendancesDto, { items: [] });
    expect((await validate(emptyBatch)).map((e) => e.property)).toContain('items');

    const oversizedItems = Array.from({ length: 201 }, (_, idx) => ({
      athleteId: `550e8400-e29b-41d4-a716-${String(idx).padStart(12, '0')}`,
      actualStatus: ActualAttendanceStatus.PRESENT,
    }));
    const oversizedBatch = plainToInstance(ConfirmAttendancesDto, {
      items: oversizedItems,
    });
    expect((await validate(oversizedBatch)).map((e) => e.property)).toContain('items');

    const duplicateAthleteBatch = plainToInstance(ConfirmAttendancesDto, {
      items: [
        { athleteId: ATHLETE_1, actualStatus: ActualAttendanceStatus.PRESENT },
        { athleteId: ATHLETE_1, actualStatus: ActualAttendanceStatus.ABSENT },
      ],
    });
    expect((await validate(duplicateAthleteBatch)).map((e) => e.property)).toContain(
      'items',
    );

    const invalidNested = plainToInstance(ConfirmAttendancesDto, {
      items: [{ athleteId: 'not-uuid', actualStatus: 'LATE' }],
    });
    expect(await validate(invalidNested)).toHaveLength(1);
  });
});
