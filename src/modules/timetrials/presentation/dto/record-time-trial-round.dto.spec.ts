import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Visibility } from '../../../../shared/domain/visibility.enum';
import { TimingMethod } from '../../domain/enums/timing-method.enum';
import { TrackCondition } from '../../domain/enums/track-condition.enum';
import { WindCondition } from '../../domain/enums/wind-condition.enum';
import { CreateTimeTrialBlockDto } from './create-time-trial-block.dto';
import { ListRoundsQueryDto } from './list-rounds-query.dto';
import { RecordTimeTrialRoundDto } from './record-time-trial-round.dto';

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440011';

describe('CreateTimeTrialBlockDto, RecordTimeTrialRoundDto & ListRoundsQueryDto', () => {
  it('should accept valid block, online round (with nested splits & strict ISO recordedAt) and query filters', async () => {
    const validBlock = plainToInstance(CreateTimeTrialBlockDto, {
      testTypeId: VALID_UUID,
      trackCondition: TrackCondition.DRY,
      windCondition: WindCondition.TAILWIND,
      timingMethod: TimingMethod.PHOTOCELL,
      hasRivals: true,
      notes: 'Pista seca y rápida',
    });
    expect(
      await validate(validBlock, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);

    const validRound = plainToInstance(RecordTimeTrialRoundDto, {
      athleteId: VALID_UUID,
      roundNumber: 1,
      timeMs: 32450,
      reactionTimeMs: 142,
      restSeconds: 180,
      splits: [
        { label: 'Holeshot', timeMs: 3120 },
        { label: 'Meta', timeMs: 32450 },
      ],
      bikeSetupId: VALID_UUID,
      psiFront: 85.5,
      psiRear: 90,
      visibility: Visibility.ORGANIZATION,
      recordedAt: '2026-04-02T15:00:00.000Z',
    });
    expect(
      await validate(validRound, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);

    const query = plainToInstance(ListRoundsQueryDto, {
      trackId: VALID_UUID,
      testTypeId: VALID_UUID,
      from: '2026-04-01T00:00:00.000Z',
      to: '2026-04-30T23:59:59.999Z',
      includeInvalid: 'true',
      limit: '25',
      offset: '0',
    });
    expect(await validate(query)).toHaveLength(0);
    const queryFalse = plainToInstance(ListRoundsQueryDto, {
      includeInvalid: 'false',
    });
    expect(await validate(queryFalse)).toHaveLength(0);
    expect(queryFalse.includeInvalid).toBe(false);

    const queryBadBool = plainToInstance(ListRoundsQueryDto, {
      includeInvalid: 'maybe',
    });
    expect((await validate(queryBadBool)).map((e) => e.property)).toContain(
      'includeInvalid',
    );
  });

  it('should reject floating-point timeMs (32.5), invalid splits (> 10 or non-integer timeMs), bad PSI, invalid ISO recordedAt and bad block enums', async () => {
    const floatTimeRound = plainToInstance(RecordTimeTrialRoundDto, {
      athleteId: VALID_UUID,
      roundNumber: 0,
      timeMs: 32.5,
      reactionTimeMs: 0,
      restSeconds: -1,
      psiFront: 5,
      psiRear: 160,
      recordedAt: 'yesterday',
    });
    const roundErrors = await validate(floatTimeRound);
    expect(roundErrors.map((e) => e.property)).toEqual(
      expect.arrayContaining([
        'roundNumber',
        'timeMs',
        'reactionTimeMs',
        'restSeconds',
        'psiFront',
        'psiRear',
        'recordedAt',
      ]),
    );

    const badSplitsRound = plainToInstance(RecordTimeTrialRoundDto, {
      athleteId: VALID_UUID,
      roundNumber: 1,
      timeMs: 30000,
      splits: Array.from({ length: 11 }, (_, i) => ({
        label: `S${i}`,
        timeMs: (i + 1) * 1000,
      })),
    });
    expect((await validate(badSplitsRound)).map((e) => e.property)).toContain('splits');

    const badNestedSplit = plainToInstance(RecordTimeTrialRoundDto, {
      athleteId: VALID_UUID,
      roundNumber: 1,
      timeMs: 30000,
      splits: [{ label: 123, timeMs: 0 }],
    });
    expect(await validate(badNestedSplit)).toHaveLength(1);

    const badBlock = plainToInstance(CreateTimeTrialBlockDto, {
      testTypeId: 'bad-uuid',
      trackCondition: 'ICY',
      timingMethod: 'GUESS',
    });
    expect((await validate(badBlock)).map((e) => e.property)).toEqual(
      expect.arrayContaining(['testTypeId', 'trackCondition', 'timingMethod']),
    );
  });
});
