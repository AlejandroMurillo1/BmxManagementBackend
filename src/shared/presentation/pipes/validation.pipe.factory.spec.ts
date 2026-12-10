import { BadRequestException } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsArray, IsInt, IsOptional, Min, ValidateNested } from 'class-validator';
import { createValidationPipe } from './validation.pipe.factory';

class ChildSampleDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  x!: number;
}

class SampleDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  n!: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => ChildSampleDto)
  child?: ChildSampleDto;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChildSampleDto)
  items?: ChildSampleDto[];
}

describe('createValidationPipe', () => {
  const pipe = createValidationPipe();

  it('[SH-VP-01] should transform and validate a valid payload into a DTO instance', async () => {
    const result = (await pipe.transform(
      { n: '5' },
      { type: 'body', metatype: SampleDto },
    )) as SampleDto;

    expect(result).toBeInstanceOf(SampleDto);
    expect(result.n).toBe(5);
  });

  it('[SH-VP-02] should reject non-whitelisted properties with BadRequestException VALIDATION_FAILED', async () => {
    let caught: unknown;
    try {
      await pipe.transform(
        { n: 1, hacker: true },
        { type: 'body', metatype: SampleDto },
      );
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(BadRequestException);
    const response = (caught as BadRequestException).getResponse() as {
      code: string;
      details: Array<{ field: string; constraints: string[] }>;
    };
    expect(response.code).toBe('VALIDATION_FAILED');
    expect(response.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'hacker' })]),
    );
  });

  it('[SH-VP-03] should format nested and array validation errors using dot-separated field paths', async () => {
    let caught: unknown;
    try {
      await pipe.transform(
        { n: 1, child: { x: -1 }, items: [{ x: 0 }] },
        { type: 'body', metatype: SampleDto },
      );
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(BadRequestException);
    const response = (caught as BadRequestException).getResponse() as {
      details: Array<{ field: string }>;
    };
    const fields = response.details.map((d) => d.field);
    expect(fields).toContain('child.x');
    expect(fields).toContain('items.0.x');
  });

  it('[SH-VP-04] should report all missing required fields on an empty payload', async () => {
    let caught: unknown;
    try {
      await pipe.transform({}, { type: 'body', metatype: SampleDto });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(BadRequestException);
    const response = (caught as BadRequestException).getResponse() as {
      details: Array<{ field: string }>;
    };
    expect(response.details.map((d) => d.field)).toContain('n');
  });
});
