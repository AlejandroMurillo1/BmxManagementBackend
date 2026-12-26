import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Gender } from '../../../iam';
import { TimingMethod } from '../../../timetrials';
import {
  ANALYTICS_CALI_TRACK_ID,
  ANALYTICS_HOLESHOT_TEST_TYPE_ID,
} from '../../testing/analytics.fixtures';
import { LeaderboardQueryDto } from './leaderboard-query.dto';

describe('LeaderboardQueryDto', () => {
  it('should require trackId and testTypeId, default limit=50/offset=0, and accept valid demographic/timing filters', async () => {
    const minimal = plainToInstance(LeaderboardQueryDto, {
      trackId: ANALYTICS_CALI_TRACK_ID,
      testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
    });
    expect(await validate(minimal)).toHaveLength(0);
    expect(minimal.limit).toBe(50);
    expect(minimal.offset).toBe(0);

    const full = plainToInstance(LeaderboardQueryDto, {
      trackId: ANALYTICS_CALI_TRACK_ID,
      testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
      gender: Gender.FEMALE,
      category: '  Junior Women  ',
      timingMethod: TimingMethod.PHOTOCELL,
      from: '2026-04-01T00:00:00.000Z',
      to: '2026-04-15T23:59:59.000Z',
      limit: '25',
      offset: '10',
    });
    expect(await validate(full)).toHaveLength(0);
    expect(full.category).toBe('Junior Women');
    expect(full.limit).toBe(25);
    expect(full.offset).toBe(10);
  });

  it('should reject missing trackId/testTypeId, invalid gender/category, and limit > 100 or offset < 0', async () => {
    const missingRequired = plainToInstance(LeaderboardQueryDto, {});
    const reqErrors = await validate(missingRequired);
    expect(reqErrors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['trackId', 'testTypeId']),
    );

    const badOptional = plainToInstance(LeaderboardQueryDto, {
      trackId: ANALYTICS_CALI_TRACK_ID,
      testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
      gender: 'UNKNOWN',
      category: 12345,
      timingMethod: 'INVALID',
      from: 'bad',
      to: 'bad',
      limit: 101,
      offset: -1,
    });
    const optErrors = await validate(badOptional);
    expect(optErrors.map((e) => e.property)).toEqual(
      expect.arrayContaining([
        'gender',
        'category',
        'timingMethod',
        'from',
        'to',
        'limit',
        'offset',
      ]),
    );
  });
});
