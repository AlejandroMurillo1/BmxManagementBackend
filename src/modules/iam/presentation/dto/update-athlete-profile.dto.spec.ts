import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Gender } from '../../domain/enums/gender.enum';
import { UpdateAthleteProfileDto } from './update-athlete-profile.dto';

describe('UpdateAthleteProfileDto', () => {
  it('[IAM-DTO-08] should accept empty payload {}, explicit null values and valid optional fields', async () => {
    const empty = plainToInstance(UpdateAthleteProfileDto, {});
    expect(await validate(empty, { whitelist: true, forbidNonWhitelisted: true })).toHaveLength(
      0,
    );

    const nullable = plainToInstance(UpdateAthleteProfileDto, {
      category: null,
      gender: null,
      birthDate: null,
    });
    expect(
      await validate(nullable, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);

    const populated = plainToInstance(UpdateAthleteProfileDto, {
      birthDate: '2005-08-15',
      gender: Gender.MALE,
      category: 'Junior',
    });
    expect(
      await validate(populated, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);
  });

  it('should reject malformed birthDate or invalid gender', async () => {
    const invalid = plainToInstance(UpdateAthleteProfileDto, {
      birthDate: '15-08-2005',
      gender: 'INVALID',
    });
    const errors = await validate(invalid);
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['birthDate', 'gender']),
    );
  });
});
