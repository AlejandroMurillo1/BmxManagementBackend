import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { MeasurementMethod } from '../../domain/enums/measurement-method.enum';
import { SEEDED_EXERCISE_BACK_SQUAT_ID } from '../../testing/physical.fixtures';
import { CreateOneRmDto } from './create-one-rm.dto';
import { ListOneRmQueryDto } from './list-one-rm-query.dto';

describe('CreateOneRmDto & ListOneRmQueryDto', () => {
  it('should accept valid CreateOneRmDto and ListOneRmQueryDto with boolean query coercion', async () => {
    const dto = plainToInstance(CreateOneRmDto, {
      exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
      weightKg: 142.5,
      measurementMethod: MeasurementMethod.ENCODER,
      recordedAt: '2026-04-15',
      notes: 'Control VBT',
    });
    expect(
      await validate(dto, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);

    const queryTrue = plainToInstance(ListOneRmQueryDto, {
      exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
      from: '2026-01-01',
      to: '2026-04-15',
      verifiedOnly: 'true',
    });
    expect(await validate(queryTrue)).toHaveLength(0);
    expect(queryTrue.verifiedOnly).toBe(true);

    const queryFalse = plainToInstance(ListOneRmQueryDto, {
      verifiedOnly: 'false',
    });
    expect(await validate(queryFalse)).toHaveLength(0);
    expect(queryFalse.verifiedOnly).toBe(false);
  });

  it('should reject out-of-range weightKg, invalid method, malformed recordedAt date, long notes, and invalid query params', async () => {
    const invalidDto = plainToInstance(CreateOneRmDto, {
      exerciseId: 'bad-uuid',
      weightKg: 500.5,
      measurementMethod: 'GUESSED',
      recordedAt: '15-04-2026',
      notes: 'x'.repeat(1001),
    });
    const errors = await validate(invalidDto);
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining([
        'exerciseId',
        'weightKg',
        'measurementMethod',
        'recordedAt',
        'notes',
      ]),
    );

    const zeroWeight = plainToInstance(CreateOneRmDto, {
      exerciseId: SEEDED_EXERCISE_BACK_SQUAT_ID,
      weightKg: 0,
      measurementMethod: MeasurementMethod.DIRECT_TEST,
      recordedAt: '2026-04-15',
    });
    expect((await validate(zeroWeight)).map((e) => e.property)).toContain('weightKg');

    const badQuery = plainToInstance(ListOneRmQueryDto, {
      exerciseId: 'bad',
      from: '2026/01/01',
      to: 'bad',
      verifiedOnly: 'maybe',
    });
    const queryErrors = await validate(badQuery);
    expect(queryErrors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['exerciseId', 'from', 'to', 'verifiedOnly']),
    );
  });
});
