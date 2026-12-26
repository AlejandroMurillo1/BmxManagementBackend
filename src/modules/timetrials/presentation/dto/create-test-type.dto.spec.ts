import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TestTypeCategory } from '../../domain/enums/test-type-category.enum';
import { CreateTestTypeDto } from './create-test-type.dto';
import { ListTestTypesQueryDto } from './list-test-types-query.dto';

const VALID_ORG_ID = '550e8400-e29b-41d4-a716-446655440021';

describe('CreateTestTypeDto & ListTestTypesQueryDto', () => {
  it('should accept valid CreateTestTypeDto and ListTestTypesQueryDto', async () => {
    const dto = plainToInstance(CreateTestTypeDto, {
      organizationId: VALID_ORG_ID,
      name: 'Sprint 30m',
      category: TestTypeCategory.SPRINT,
      distanceMeters: 30,
    });
    expect(
      await validate(dto, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);

    const query = plainToInstance(ListTestTypesQueryDto, {
      organizationId: VALID_ORG_ID,
    });
    expect(await validate(query)).toHaveLength(0);
  });

  it('should reject invalid organizationId, short/long name, invalid category and distanceMeters outside 1..2000', async () => {
    const invalidDto = plainToInstance(CreateTestTypeDto, {
      organizationId: 'bad-uuid',
      name: 'S',
      category: 'MARATHON',
      distanceMeters: 0,
    });
    const errors = await validate(invalidDto);
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['organizationId', 'name', 'category', 'distanceMeters']),
    );

    const tooFar = plainToInstance(CreateTestTypeDto, {
      organizationId: VALID_ORG_ID,
      name: 'Prueba Larga',
      category: TestTypeCategory.OTHER,
      distanceMeters: 2001,
    });
    expect((await validate(tooFar)).map((e) => e.property)).toContain('distanceMeters');

    const nonStringName = plainToInstance(CreateTestTypeDto, {
      organizationId: VALID_ORG_ID,
      name: 999,
      category: TestTypeCategory.SPRINT,
    });
    expect((await validate(nonStringName)).map((e) => e.property)).toContain('name');

    const badQuery = plainToInstance(ListTestTypesQueryDto, {
      organizationId: 'not-a-uuid',
    });
    expect(await validate(badQuery)).toHaveLength(1);
  });
});
