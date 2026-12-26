import { WindCondition } from '../../../domain/enums/wind-condition.enum';
import { aTimeTrialBlock } from '../../../testing/timetrials.fixtures';
import { TimeTrialBlockMapper } from './time-trial-block.mapper';

describe('TimeTrialBlockMapper', () => {
  it('should round-trip TimeTrialBlock preserving nullable windCondition and notes', () => {
    const withOptionals = aTimeTrialBlock({
      windCondition: WindCondition.HEADWIND,
      hasRivals: true,
      notes: 'Viento en contra en primera recta',
    });
    expect(
      TimeTrialBlockMapper.toDomain(TimeTrialBlockMapper.toOrm(withOptionals)).toSnapshot(),
    ).toEqual(withOptionals.toSnapshot());

    const minimal = aTimeTrialBlock({ windCondition: null, notes: null });
    expect(
      TimeTrialBlockMapper.toDomain(TimeTrialBlockMapper.toOrm(minimal)).toSnapshot(),
    ).toEqual(minimal.toSnapshot());
  });
});
