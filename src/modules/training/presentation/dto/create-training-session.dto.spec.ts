import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Visibility } from '../../../../shared/domain/visibility.enum';
import { SessionStatus } from '../../domain/enums/session-status.enum';
import { SessionType } from '../../domain/enums/session-type.enum';
import { CreateTrainingSessionDto } from './create-training-session.dto';
import { UpdateTrainingSessionDto } from './update-training-session.dto';

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440021';

describe('CreateTrainingSessionDto & UpdateTrainingSessionDto', () => {
  it('[TR-DTO-01] should accept a valid CreateTrainingSessionDto with ISO scheduledAt and 0 errors', async () => {
    const dto = plainToInstance(CreateTrainingSessionDto, {
      organizationId: VALID_UUID,
      cycleId: VALID_UUID,
      trackId: VALID_UUID,
      title: 'Partidor y Primera Recta',
      sessionType: SessionType.GATE_START,
      scheduledAt: '2026-03-15T15:00:00.000Z',
      durationMinutes: 60,
      visibility: Visibility.ORGANIZATION,
      planNotes: '8 salidas de partidor con descanso completo',
    });

    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors).toHaveLength(0);
  });

  it('[TR-DTO-02] should reject invalid sessionType (RACE), invalid scheduledAt (mañana) and durationMinutes = 0 or 601', async () => {
    const invalidDto = plainToInstance(CreateTrainingSessionDto, {
      organizationId: 'bad-uuid',
      title: '',
      sessionType: 'RACE',
      scheduledAt: 'mañana',
      durationMinutes: 0,
      visibility: 'PUBLIC',
    });

    const errors = await validate(invalidDto);
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining([
        'organizationId',
        'title',
        'sessionType',
        'scheduledAt',
        'durationMinutes',
        'visibility',
      ]),
    );

    const tooLongDuration = plainToInstance(CreateTrainingSessionDto, {
      title: 'Maratón',
      sessionType: SessionType.TRACK,
      scheduledAt: '2026-03-15T15:00:00.000Z',
      durationMinutes: 601,
    });
    const highErrors = await validate(tooLongDuration);
    expect(highErrors.map((e) => e.property)).toContain('durationMinutes');
  });

  it('should accept partial UpdateTrainingSessionDto including status transitions and nullable fields', async () => {
    const validPatch = plainToInstance(UpdateTrainingSessionDto, {
      durationMinutes: 75,
      coachSummary: 'Excelente reacción al partidor',
      status: SessionStatus.COMPLETED,
      cycleId: null,
      trackId: null,
    });

    expect(
      await validate(validPatch, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);

    const invalidPatch = plainToInstance(UpdateTrainingSessionDto, {
      title: 'x'.repeat(151),
      status: 'FINISHED',
      durationMinutes: 0,
    });
    const errors = await validate(invalidPatch);
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['title', 'status', 'durationMinutes']),
    );
  });
});
