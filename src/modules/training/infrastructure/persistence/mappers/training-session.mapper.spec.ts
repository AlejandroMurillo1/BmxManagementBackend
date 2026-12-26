import {
  anAutonomousSession,
  aTrainingSession,
} from '../../../testing/training.fixtures';
import { TrainingSessionOrmEntity } from '../entities/training-session.orm-entity';
import { TrainingSessionMapper } from './training-session.mapper';

describe('TrainingSessionMapper', () => {
  it('[TR-MAP-02] should round-trip organization and autonomous TrainingSession <-> TrainingSessionOrmEntity', () => {
    const orgSession = aTrainingSession({
      trackId: '550e8400-e29b-41d4-a716-446655440099',
      coachSummary: 'Excelente bloque',
    });
    const orm = TrainingSessionMapper.toOrm(orgSession);
    expect(orm).toBeInstanceOf(TrainingSessionOrmEntity);
    expect(TrainingSessionMapper.toDomain(orm).toSnapshot()).toEqual(
      orgSession.toSnapshot(),
    );

    const autoSession = anAutonomousSession({
      durationMinutes: null,
      planNotes: null,
    });
    const autoOrm = TrainingSessionMapper.toOrm(autoSession);
    expect(autoOrm.organizationId).toBeNull();
    expect(autoOrm.durationMinutes).toBeNull();
    expect(TrainingSessionMapper.toDomain(autoOrm).toSnapshot()).toEqual(
      autoSession.toSnapshot(),
    );
  });
});
