import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Gender } from '../../domain/enums/gender.enum';
import { RegisterDto } from './register.dto';

async function validateDto(payload: Record<string, unknown>) {
  const dto = plainToInstance(RegisterDto, payload);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return { dto, errors };
}

describe('RegisterDto', () => {
  const basePayload = {
    email: '  Mariana@BMX.co ',
    password: 'Password123!',
    firstName: 'Mariana',
    lastName: 'Pajon',
  };

  it('[IAM-DTO-01] [IAM-DTO-04] should validate valid RegisterDto, normalize email to lowercase and default createAthleteProfile=true', async () => {
    const { dto, errors } = await validateDto({
      ...basePayload,
      birthDate: '1991-10-10',
      gender: Gender.FEMALE,
      category: 'Elite Women',
    });

    expect(errors).toHaveLength(0);
    expect(dto.email).toBe('mariana@bmx.co');
    expect(dto.createAthleteProfile).toBe(true);
  });

  it('[IAM-DTO-02] should reject password <10, >128, missing digit or missing letter', async () => {
    for (const badPassword of ['Short1234', 'a'.repeat(129) + '1', 'OnlyLettersHere', '12345678901']) {
      const { errors } = await validateDto({ ...basePayload, password: badPassword });
      expect(errors.map((e) => e.property)).toContain('password');
    }
  });

  it('[IAM-DTO-03] should reject invalid or >254 char email', async () => {
    for (const badEmail of ['not-an-email', `${'a'.repeat(250)}@b.co`]) {
      const { errors } = await validateDto({ ...basePayload, email: badEmail });
      expect(errors.map((e) => e.property)).toContain('email');
    }
  });

  it('[IAM-DTO-05] should reject invalid gender or non-YYYY-MM-DD birthDate', async () => {
    const { errors } = await validateDto({
      ...basePayload,
      gender: 'X',
      birthDate: '2010/01/01',
    });
    const props = errors.map((e) => e.property);
    expect(props).toContain('gender');
    expect(props).toContain('birthDate');
  });
});
