import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { TimingMethod } from '../enums/timing-method.enum';
import { TrackCondition } from '../enums/track-condition.enum';
import { WindCondition } from '../enums/wind-condition.enum';
import { TimeTrialBlock } from './time-trial-block.entity';

describe('TimeTrialBlock entity', () => {
  const clock = new FixedClock('2026-04-02T14:00:00.000Z');
  const sessionId = '550e8400-e29b-41d4-a716-446655440041';
  const testTypeId = '30000000-0000-4000-8000-000000000002';
  const creatorId = '550e8400-e29b-41d4-a716-446655440001';

  it('[TT-BLK-01] should create a time trial block with server UUID, clock timestamp, normalized notes and default flags', () => {
    const block = TimeTrialBlock.createForSession(
      {
        sessionId,
        testTypeId,
        trackCondition: TrackCondition.DRY,
        windCondition: WindCondition.TAILWIND,
        timingMethod: TimingMethod.PHOTOCELL,
        hasRivals: true,
        notes: '  Pista rápida tras mantenimiento  ',
        createdBy: creatorId,
      },
      clock,
    );

    expect(block.id).toBeDefined();
    expect(block.sessionId).toBe(sessionId);
    expect(block.testTypeId).toBe(testTypeId);
    expect(block.trackCondition).toBe(TrackCondition.DRY);
    expect(block.windCondition).toBe(WindCondition.TAILWIND);
    expect(block.timingMethod).toBe(TimingMethod.PHOTOCELL);
    expect(block.hasRivals).toBe(true);
    expect(block.notes).toBe('Pista rápida tras mantenimiento');
    expect(block.createdBy).toBe(creatorId);
    expect(block.createdAt.toISOString()).toBe('2026-04-02T14:00:00.000Z');
    expect(TimeTrialBlock.restore(block.toSnapshot()).toSnapshot()).toEqual(
      block.toSnapshot(),
    );

    const minimalBlock = TimeTrialBlock.createForSession(
      {
        sessionId,
        testTypeId,
        trackCondition: TrackCondition.WET,
        timingMethod: TimingMethod.MANUAL_STOPWATCH,
        notes: '   ',
        createdBy: creatorId,
      },
      clock,
    );
    expect(minimalBlock.windCondition).toBeNull();
    expect(minimalBlock.hasRivals).toBe(false);
    expect(minimalBlock.notes).toBeNull();
  });

  it('should reject blank sessionId, testTypeId, createdBy or notes > 2000 chars', () => {
    expect(() =>
      TimeTrialBlock.createForSession(
        {
          sessionId: '  ',
          testTypeId,
          trackCondition: TrackCondition.DRY,
          timingMethod: TimingMethod.PHOTOCELL,
          createdBy: creatorId,
        },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_TIME_TRIAL_BLOCK' }));

    expect(() =>
      TimeTrialBlock.createForSession(
        {
          sessionId,
          testTypeId: '  ',
          trackCondition: TrackCondition.DRY,
          timingMethod: TimingMethod.PHOTOCELL,
          createdBy: creatorId,
        },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_TIME_TRIAL_BLOCK' }));

    expect(() =>
      TimeTrialBlock.createForSession(
        {
          sessionId,
          testTypeId,
          trackCondition: TrackCondition.DRY,
          timingMethod: TimingMethod.PHOTOCELL,
          createdBy: '  ',
        },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_TIME_TRIAL_BLOCK' }));

    expect(() =>
      TimeTrialBlock.createForSession(
        {
          sessionId,
          testTypeId,
          trackCondition: TrackCondition.DRY,
          timingMethod: TimingMethod.PHOTOCELL,
          notes: 'x'.repeat(2001),
          createdBy: creatorId,
        },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_TIME_TRIAL_BLOCK' }));
  });
});
