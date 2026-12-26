import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TimingMethod } from '../../../timetrials';
import {
  ANALYTICS_CALI_TRACK_ID,
  ANALYTICS_HOLESHOT_TEST_TYPE_ID,
} from '../../testing/analytics.fixtures';
import { DashboardQueryDto } from './dashboard-query.dto';
import { EvolutionQueryDto } from './evolution-query.dto';
import { PrQueryDto } from './pr-query.dto';

describe('EvolutionQueryDto, PrQueryDto & DashboardQueryDto', () => {
  it('should accept valid optional filters for EvolutionQueryDto, PrQueryDto and DashboardQueryDto (7..365)', async () => {
    const evolution = plainToInstance(EvolutionQueryDto, {
      trackId: ANALYTICS_CALI_TRACK_ID,
      testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
      timingMethod: TimingMethod.PHOTOCELL,
      from: '2026-04-01T00:00:00.000Z',
      to: '2026-04-15T23:59:59.000Z',
    });
    expect(await validate(evolution)).toHaveLength(0);
    expect(await validate(plainToInstance(EvolutionQueryDto, {}))).toHaveLength(0);

    const pr = plainToInstance(PrQueryDto, {
      trackId: ANALYTICS_CALI_TRACK_ID,
      testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
    });
    expect(await validate(pr)).toHaveLength(0);
    expect(await validate(plainToInstance(PrQueryDto, {}))).toHaveLength(0);

    const dashboard = plainToInstance(DashboardQueryDto, { days: '30' });
    expect(await validate(dashboard)).toHaveLength(0);
    expect(dashboard.days).toBe(30);
    expect(await validate(plainToInstance(DashboardQueryDto, {}))).toHaveLength(0);
  });

  it('should reject malformed UUIDs, invalid timingMethod, invalid ISO timestamps, and dashboard days outside 7..365', async () => {
    const badEvolution = plainToInstance(EvolutionQueryDto, {
      trackId: 'bad',
      testTypeId: 'bad',
      timingMethod: 'LASER',
      from: 'not-iso',
      to: '2026/04/15',
    });
    const evoErrors = await validate(badEvolution);
    expect(evoErrors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['trackId', 'testTypeId', 'timingMethod', 'from', 'to']),
    );

    const badPr = plainToInstance(PrQueryDto, {
      trackId: 'bad',
      testTypeId: 'bad',
    });
    expect((await validate(badPr)).map((e) => e.property)).toEqual(
      expect.arrayContaining(['trackId', 'testTypeId']),
    );

    for (const badDays of [6, 366, 'abc']) {
      const badDash = plainToInstance(DashboardQueryDto, { days: badDays });
      expect((await validate(badDash)).map((e) => e.property)).toContain('days');
    }
  });
});
