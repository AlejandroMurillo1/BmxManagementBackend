import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ReportFatigueDto } from './report-fatigue.dto';

describe('ReportFatigueDto', () => {
  it('should accept integer rpeFatigue in 1..10 and optional athleteNotes up to 1000 chars', async () => {
    for (const rpe of [1, 7, 10]) {
      const dto = plainToInstance(ReportFatigueDto, {
        rpeFatigue: rpe,
        athleteNotes: 'Piernas pesadas en las últimas 2 rondas',
      });
      expect(
        await validate(dto, { whitelist: true, forbidNonWhitelisted: true }),
      ).toHaveLength(0);
    }

    const withMaxNotes = plainToInstance(ReportFatigueDto, {
      rpeFatigue: 8,
      athleteNotes: 'a'.repeat(1000),
    });
    expect(await validate(withMaxNotes)).toHaveLength(0);
  });

  it('[TR-DTO-04] should reject rpeFatigue = 0, 11, 7.5, uncoerced string "8", and athleteNotes > 1000 chars', async () => {
    for (const badRpe of [0, 11, 7.5, '8', null, undefined]) {
      const dto = plainToInstance(ReportFatigueDto, { rpeFatigue: badRpe });
      const errors = await validate(dto);
      expect(errors.map((e) => e.property)).toContain('rpeFatigue');
    }

    const tooLongNotes = plainToInstance(ReportFatigueDto, {
      rpeFatigue: 7,
      athleteNotes: 'a'.repeat(1001),
    });
    const noteErrors = await validate(tooLongNotes);
    expect(noteErrors.map((e) => e.property)).toContain('athleteNotes');
  });
});
