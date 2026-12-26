import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { WheelClass } from '../../domain/enums/wheel-class.enum';
import { CreateBikeSetupDto } from './create-bike-setup.dto';
import { ListBikeSetupsQueryDto } from './list-bike-setups-query.dto';
import { UpdateBikeSetupDto } from './update-bike-setup.dto';

const VALID_TIRE_UUID = '10000000-0000-4000-8000-000000000006';
const VALID_FRONT_UUID = '10000000-0000-4000-8000-000000000007';

describe('CreateBikeSetupDto, UpdateBikeSetupDto & ListBikeSetupsQueryDto', () => {
  it('[EQ-DTO-01] should accept a complete valid CreateBikeSetupDto payload with 0 errors', async () => {
    const dto = plainToInstance(CreateBikeSetupDto, {
      name: 'Meybo Holeshot Carbon',
      wheelClass: WheelClass.CLASS_20,
      frame: 'Meybo HSX',
      frameSize: 'Pro XXL',
      handlebar: 'Box One',
      handlebarRiseIn: 8.25,
      crankLengthMm: 175,
      chainringTeeth: 44,
      rearCogTeeth: 16,
      rearTireId: VALID_TIRE_UUID,
      frontTireId: VALID_FRONT_UUID,
      defaultPsiFront: 85.5,
      defaultPsiRear: 90.25,
      isPrimary: true,
    });

    const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
    expect(errors).toHaveLength(0);
  });

  it('[EQ-DTO-02] should accept exact boundary values (chainring 20/60, cog 10/25, crank 100.0/200.0/172.5, rise 0/15, psi 10/150)', async () => {
    const minBoundary = plainToInstance(CreateBikeSetupDto, {
      name: 'A',
      wheelClass: WheelClass.CLASS_20,
      handlebarRiseIn: 0,
      crankLengthMm: 100.0,
      chainringTeeth: 20,
      rearCogTeeth: 10,
      rearTireId: VALID_TIRE_UUID,
      defaultPsiFront: 10,
      defaultPsiRear: 10,
    });
    expect(
      await validate(minBoundary, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);

    const maxBoundary = plainToInstance(CreateBikeSetupDto, {
      name: 'x'.repeat(80),
      wheelClass: WheelClass.CRUISER_24,
      handlebarRiseIn: 15,
      crankLengthMm: 200.0,
      chainringTeeth: 60,
      rearCogTeeth: 25,
      rearTireId: VALID_TIRE_UUID,
      defaultPsiFront: 150,
      defaultPsiRear: 150,
    });
    expect(
      await validate(maxBoundary, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);

    const halfMillimeterCrank = plainToInstance(CreateBikeSetupDto, {
      name: 'Half mm crank',
      wheelClass: WheelClass.CLASS_20,
      crankLengthMm: 172.5,
      chainringTeeth: 44,
      rearCogTeeth: 16,
      rearTireId: VALID_TIRE_UUID,
    });
    expect(
      await validate(halfMillimeterCrank, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);
  });

  it('[EQ-DTO-03] should reject out-of-range teeth, 2-decimal crankLengthMm (172.55) and non-UUID rearTireId', async () => {
    const tooLow = plainToInstance(CreateBikeSetupDto, {
      name: '',
      wheelClass: 'INVALID_CLASS',
      crankLengthMm: 172.55,
      chainringTeeth: 19,
      rearCogTeeth: 9,
      rearTireId: 'not-a-uuid',
    });
    const lowErrors = await validate(tooLow);
    expect(lowErrors.map((e) => e.property)).toEqual(
      expect.arrayContaining([
        'name',
        'wheelClass',
        'crankLengthMm',
        'chainringTeeth',
        'rearCogTeeth',
        'rearTireId',
      ]),
    );

    const tooHigh = plainToInstance(CreateBikeSetupDto, {
      name: 'Bike',
      wheelClass: WheelClass.CLASS_20,
      crankLengthMm: 201,
      chainringTeeth: 61,
      rearCogTeeth: 26,
      rearTireId: VALID_TIRE_UUID,
      handlebarRiseIn: 15.5,
      defaultPsiFront: 9.5,
      defaultPsiRear: 151,
    });
    const highErrors = await validate(tooHigh);
    expect(highErrors.map((e) => e.property)).toEqual(
      expect.arrayContaining([
        'crankLengthMm',
        'chainringTeeth',
        'rearCogTeeth',
        'handlebarRiseIn',
        'defaultPsiFront',
        'defaultPsiRear',
      ]),
    );
  });

  it('[EQ-DTO-04] should reject non-whitelisted properties such as athleteId', async () => {
    const dto = plainToInstance(CreateBikeSetupDto, {
      athleteId: '550e8400-e29b-41d4-a716-446655440010',
      name: 'Bike',
      wheelClass: WheelClass.CLASS_20,
      crankLengthMm: 175,
      chainringTeeth: 44,
      rearCogTeeth: 16,
      rearTireId: VALID_TIRE_UUID,
    });

    const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
    expect(errors.map((e) => e.property)).toContain('athleteId');
  });

  it('[EQ-DTO-05] should validate UpdateBikeSetupDto partial patches (including isPrimary) and ListBikeSetupsQueryDto boolean parsing', async () => {
    const patch = plainToInstance(UpdateBikeSetupDto, {
      isPrimary: true,
      frame: null,
    });
    expect(
      await validate(patch, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);

    const invalidPatch = plainToInstance(UpdateBikeSetupDto, {
      chainringTeeth: 10,
      isPrimary: 'not-bool',
    });
    const patchErrors = await validate(invalidPatch);
    expect(patchErrors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['chainringTeeth', 'isPrimary']),
    );

    const queryTrue = plainToInstance(ListBikeSetupsQueryDto, {
      includeArchived: 'true',
    });
    expect(queryTrue.includeArchived).toBe(true);
    expect(await validate(queryTrue)).toHaveLength(0);

    const queryFalse = plainToInstance(ListBikeSetupsQueryDto, {
      includeArchived: 'false',
    });
    expect(queryFalse.includeArchived).toBe(false);
    expect(await validate(queryFalse)).toHaveLength(0);

    const queryInvalid = plainToInstance(ListBikeSetupsQueryDto, {
      includeArchived: 'yes',
    });
    expect((await validate(queryInvalid)).map((e) => e.property)).toContain(
      'includeArchived',
    );
  });
});
