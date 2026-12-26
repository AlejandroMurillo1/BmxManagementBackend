import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateBodyMeasurementDto } from './create-body-measurement.dto';
import { ListBodyMeasurementsQueryDto } from './list-body-measurements-query.dto';

describe('CreateBodyMeasurementDto & ListBodyMeasurementsQueryDto', () => {
  it('should accept valid CreateBodyMeasurementDto (full and minimal) and ListBodyMeasurementsQueryDto', async () => {
    const fullDto = plainToInstance(CreateBodyMeasurementDto, {
      weightKg: 70.4,
      heightCm: 176.5,
      bodyFatPct: 10.2,
      extraMetrics: { wingspanCm: 178 },
      recordedAt: '2026-04-15',
    });
    expect(
      await validate(fullDto, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);

    const minimalDto = plainToInstance(CreateBodyMeasurementDto, {
      weightKg: 68,
      recordedAt: '2026-04-10',
    });
    expect(await validate(minimalDto)).toHaveLength(0);

    const query = plainToInstance(ListBodyMeasurementsQueryDto, {
      from: '2026-01-01',
      to: '2026-04-15',
    });
    expect(await validate(query)).toHaveLength(0);
  });

  it('should reject out-of-range weightKg, heightCm, bodyFatPct, non-object extraMetrics and malformed date strings', async () => {
    const invalidDto = plainToInstance(CreateBodyMeasurementDto, {
      weightKg: 251,
      heightCm: 79,
      bodyFatPct: 61,
      extraMetrics: ['not-an-object'],
      recordedAt: '2026/04/15',
    });
    const errors = await validate(invalidDto);
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining([
        'weightKg',
        'heightCm',
        'bodyFatPct',
        'extraMetrics',
        'recordedAt',
      ]),
    );

    const badQuery = plainToInstance(ListBodyMeasurementsQueryDto, {
      from: 'not-iso',
      to: '15-04-2026',
    });
    expect((await validate(badQuery)).map((e) => e.property)).toEqual(
      expect.arrayContaining(['from', 'to']),
    );
  });
});
