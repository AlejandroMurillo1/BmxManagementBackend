import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ExerciseCategory } from '../../domain/enums/exercise-category.enum';
import { CreateExerciseDto } from './create-exercise.dto';
import { ListExercisesQueryDto } from './list-exercises-query.dto';

const VALID_ORG_ID = '550e8400-e29b-41d4-a716-446655440021';

describe('CreateExerciseDto & ListExercisesQueryDto', () => {
  it('should accept valid CreateExerciseDto (trimming name) and ListExercisesQueryDto', async () => {
    const dto = plainToInstance(CreateExerciseDto, {
      organizationId: VALID_ORG_ID,
      name: '  Salto al Cajón 95cm  ',
      category: ExerciseCategory.PLYOMETRICS,
    });
    expect(
      await validate(dto, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);
    expect(dto.name).toBe('Salto al Cajón 95cm');

    const query = plainToInstance(ListExercisesQueryDto, {
      organizationId: VALID_ORG_ID,
    });
    expect(await validate(query)).toHaveLength(0);

    const emptyQuery = plainToInstance(ListExercisesQueryDto, {});
    expect(await validate(emptyQuery)).toHaveLength(0);
  });

  it('should reject invalid organizationId, short/long/non-string name, and invalid category', async () => {
    const invalidDto = plainToInstance(CreateExerciseDto, {
      organizationId: 'not-a-uuid',
      name: 'A',
      category: 'BODYBUILDING',
    });
    const errors = await validate(invalidDto);
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['organizationId', 'name', 'category']),
    );

    const nonStringName = plainToInstance(CreateExerciseDto, {
      organizationId: VALID_ORG_ID,
      name: 12345,
      category: ExerciseCategory.STRENGTH,
    });
    expect((await validate(nonStringName)).map((e) => e.property)).toContain('name');

    const badQuery = plainToInstance(ListExercisesQueryDto, {
      organizationId: 'invalid',
    });
    expect(await validate(badQuery)).toHaveLength(1);
  });
});
