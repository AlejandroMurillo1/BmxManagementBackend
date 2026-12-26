import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateTrainingCycleDto } from './create-training-cycle.dto';
import { ListTrainingCyclesQueryDto } from './list-training-cycles-query.dto';
import { UpdateTrainingCycleDto } from './update-training-cycle.dto';

const VALID_ORG_ID = '550e8400-e29b-41d4-a716-446655440021';

describe('CreateTrainingCycleDto, UpdateTrainingCycleDto & ListTrainingCyclesQueryDto', () => {
  it('should accept valid organization and personal CreateTrainingCycleDto payloads', async () => {
    const orgDto = plainToInstance(CreateTrainingCycleDto, {
      organizationId: VALID_ORG_ID,
      name: 'Macrociclo Copa Nacional BMX',
      startDate: '2026-03-01',
      endDate: '2026-06-30',
      notes: 'Enfoque en partidor y primera recta',
    });
    expect(
      await validate(orgDto, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);

    const personalDto = plainToInstance(CreateTrainingCycleDto, {
      name: 'Mesociclo Personal',
      startDate: '2026-04-01',
      endDate: '2026-04-30',
    });
    expect(
      await validate(personalDto, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);
  });

  it('should reject invalid name, non-YYYY-MM-DD dates and non-UUID organizationId', async () => {
    const invalidDto = plainToInstance(CreateTrainingCycleDto, {
      organizationId: 'not-a-uuid',
      name: '',
      startDate: '2026/03/01',
      endDate: '2026-13-01',
      notes: 'x'.repeat(2001),
    });

    const errors = await validate(invalidDto);
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining([
        'organizationId',
        'name',
        'startDate',
        'endDate',
        'notes',
      ]),
    );
  });

  it('should validate UpdateTrainingCycleDto and ListTrainingCyclesQueryDto', async () => {
    const validUpdate = plainToInstance(UpdateTrainingCycleDto, {
      name: 'Ciclo Ajustado',
      endDate: '2026-07-15',
      notes: null,
    });
    expect(
      await validate(validUpdate, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);

    const badUpdate = plainToInstance(UpdateTrainingCycleDto, {
      name: 'x'.repeat(121),
      startDate: 'tomorrow',
    });
    const updateErrors = await validate(badUpdate);
    expect(updateErrors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['name', 'startDate']),
    );

    const validQuery = plainToInstance(ListTrainingCyclesQueryDto, {
      organizationId: VALID_ORG_ID,
    });
    expect(await validate(validQuery)).toHaveLength(0);

    const badQuery = plainToInstance(ListTrainingCyclesQueryDto, {
      organizationId: 'bad-uuid',
    });
    expect(await validate(badQuery)).toHaveLength(1);
  });
});
