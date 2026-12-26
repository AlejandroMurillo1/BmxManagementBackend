import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { GearingCalculationQueryDto } from './gearing-calculation-query.dto';

describe('GearingCalculationQueryDto', () => {
  const validRearTireId = '10000000-0000-4000-8000-000000000005';

  it('[EQ-DTO-06] should transform query string numbers and pass validation on valid BMX gearing parameters', async () => {
    const dto = plainToInstance(GearingCalculationQueryDto, {
      chainringTeeth: '43',
      rearCogTeeth: '16',
      rearTireId: validRearTireId,
      crankLengthMm: '172.5',
    });

    const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
    expect(errors).toHaveLength(0);
    expect(dto.chainringTeeth).toBe(43);
    expect(dto.rearCogTeeth).toBe(16);
    expect(dto.crankLengthMm).toBe(172.5);
  });

  it('[EQ-DTO-07] should reject out-of-range teeth, 2-decimal crankLengthMm or invalid UUID on query parameters', async () => {
    const dto = plainToInstance(GearingCalculationQueryDto, {
      chainringTeeth: '18',
      rearCogTeeth: '0',
      rearTireId: 'bad-uuid',
      crankLengthMm: '172.55',
    });

    const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining([
        'chainringTeeth',
        'rearCogTeeth',
        'rearTireId',
        'crankLengthMm',
      ]),
    );
  });
});
