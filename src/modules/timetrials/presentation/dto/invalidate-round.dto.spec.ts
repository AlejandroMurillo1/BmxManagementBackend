import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { InvalidateRoundDto } from './invalidate-round.dto';

describe('InvalidateRoundDto (RESTful PATCH /timetrials/rounds/:roundId)', () => {
  it('should accept { isValid: false, invalidationReason } and reject isValid=true or blank/>255/non-string reason', async () => {
    const validPatch = plainToInstance(InvalidateRoundDto, {
      isValid: false,
      invalidationReason: 'Caída en peralte 2',
    });
    expect(
      await validate(validPatch, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);

    const trueIsValid = plainToInstance(InvalidateRoundDto, {
      isValid: true,
      invalidationReason: 'Reversión no permitida',
    });
    expect((await validate(trueIsValid)).map((e) => e.property)).toContain('isValid');

    const blankReason = plainToInstance(InvalidateRoundDto, {
      isValid: false,
      invalidationReason: '   ',
    });
    expect((await validate(blankReason)).map((e) => e.property)).toContain(
      'invalidationReason',
    );

    const longReason = plainToInstance(InvalidateRoundDto, {
      isValid: false,
      invalidationReason: 'x'.repeat(256),
    });
    expect((await validate(longReason)).map((e) => e.property)).toContain(
      'invalidationReason',
    );

    const nonStringReason = plainToInstance(InvalidateRoundDto, {
      isValid: false,
      invalidationReason: 404,
    });
    expect((await validate(nonStringReason)).map((e) => e.property)).toContain(
      'invalidationReason',
    );
  });
});
