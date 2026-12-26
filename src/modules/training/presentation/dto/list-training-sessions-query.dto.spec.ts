import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SessionStatus } from '../../domain/enums/session-status.enum';
import { ListTrainingSessionsQueryDto } from './list-training-sessions-query.dto';

const VALID_ORG_ID = '550e8400-e29b-41d4-a716-446655440021';

describe('ListTrainingSessionsQueryDto', () => {
  it('should accept valid filters and apply pagination defaults (limit=20, offset=0)', async () => {
    const emptyQuery = plainToInstance(ListTrainingSessionsQueryDto, {});
    expect(await validate(emptyQuery)).toHaveLength(0);
    expect(emptyQuery.limit).toBe(20);
    expect(emptyQuery.offset).toBe(0);

    const filteredQuery = plainToInstance(ListTrainingSessionsQueryDto, {
      organizationId: VALID_ORG_ID,
      from: '2026-03-01T00:00:00.000Z',
      to: '2026-03-31T23:59:59.999Z',
      status: SessionStatus.SCHEDULED,
      limit: '50',
      offset: '10',
    });

    expect(await validate(filteredQuery)).toHaveLength(0);
    expect(filteredQuery.limit).toBe(50);
    expect(filteredQuery.offset).toBe(10);
  });

  it('[TR-DTO-05] should reject invalid status (X), invalid calendar date (2026-13-01) and non-UUID organizationId', async () => {
    const invalidQuery = plainToInstance(ListTrainingSessionsQueryDto, {
      organizationId: 'not-uuid',
      status: 'X',
      from: '2026-13-01',
      to: 'not-a-date',
    });

    const errors = await validate(invalidQuery);
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['organizationId', 'status', 'from', 'to']),
    );
  });
});
