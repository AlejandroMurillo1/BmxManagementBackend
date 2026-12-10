import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PaginationQueryDto } from './pagination-query.dto';

describe('PaginationQueryDto', () => {
  it('[SH-PAG-01] should apply default limit=20 and offset=0 on an empty object', async () => {
    const dto = plainToInstance(PaginationQueryDto, {});
    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
    expect(dto.limit).toBe(20);
    expect(dto.offset).toBe(0);
  });

  it('[SH-PAG-02] should transform valid string boundary values limit="100" and offset="0" to numbers', async () => {
    const dto = plainToInstance(PaginationQueryDto, { limit: '100', offset: '0' });
    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
    expect(dto.limit).toBe(100);
    expect(dto.offset).toBe(0);
  });

  it('[SH-PAG-03] should fail validation on out-of-range or non-numeric limit and offset', async () => {
    const invalidPayloads = [
      { limit: 0 },
      { limit: 101 },
      { offset: -1 },
      { limit: 'a' },
    ];

    for (const payload of invalidPayloads) {
      const dto = plainToInstance(PaginationQueryDto, payload);
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
    }
  });
});
