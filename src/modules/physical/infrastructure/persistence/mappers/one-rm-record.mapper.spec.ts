import { MeasurementMethod } from '../../../domain/enums/measurement-method.enum';
import { aOneRmRecord } from '../../../testing/physical.fixtures';
import { OneRmRecordMapper } from './one-rm-record.mapper';

describe('OneRmRecordMapper', () => {
  it('should round-trip OneRmRecord preserving numeric weightKg, calendar recordedAt and nullable notes', () => {
    const withNotes = aOneRmRecord({
      weightKg: 152.75,
      measurementMethod: MeasurementMethod.DIRECT_TEST,
      isVerified: true,
      notes: 'Control oficial preselección',
    });
    const orm = OneRmRecordMapper.toOrm(withNotes);
    expect(orm).toMatchObject({
      id: withNotes.id,
      athleteId: withNotes.athleteId,
      exerciseId: withNotes.exerciseId,
      weightKg: 152.75,
      measurementMethod: MeasurementMethod.DIRECT_TEST,
      isVerified: true,
      recordedAt: '2026-04-15',
      recordedBy: withNotes.recordedBy,
      notes: 'Control oficial preselección',
    });
    expect(OneRmRecordMapper.toDomain(orm).toSnapshot()).toEqual(withNotes.toSnapshot());

    const withoutNotes = aOneRmRecord({ isVerified: false, notes: null });
    const ormNullNotes = OneRmRecordMapper.toOrm(withoutNotes);
    expect(OneRmRecordMapper.toDomain(ormNullNotes).toSnapshot()).toEqual(
      withoutNotes.toSnapshot(),
    );
  });
});
