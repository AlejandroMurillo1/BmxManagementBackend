import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SurfaceType } from '../../domain/enums/surface-type.enum';
import { CreateTrackDto } from './create-track.dto';
import { ListTracksQueryDto } from './list-tracks-query.dto';

describe('CreateTrackDto & ListTracksQueryDto', () => {
  it('should accept valid CreateTrackDto payloads and transform ListTracksQueryDto booleans', async () => {
    const validDto = plainToInstance(CreateTrackDto, {
      name: 'Pista Municipal Envigado',
      city: 'Envigado',
      lengthMeters: 380,
      surfaceType: SurfaceType.SOILTAC,
    });
    expect(
      await validate(validDto, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);

    const minimalDto = plainToInstance(CreateTrackDto, {
      name: 'BM',
      city: 'CA',
    });
    expect(await validate(minimalDto)).toHaveLength(0);

    const queryTrue = plainToInstance(ListTracksQueryDto, {
      city: 'Cali',
      verifiedOnly: 'true',
    });
    expect(await validate(queryTrue)).toHaveLength(0);
    expect(queryTrue.verifiedOnly).toBe(true);

    const queryFalse = plainToInstance(ListTracksQueryDto, {
      verifiedOnly: 'false',
    });
    expect(await validate(queryFalse)).toHaveLength(0);
    expect(queryFalse.verifiedOnly).toBe(false);
  });

  it('should reject short/blank name or city, out-of-range lengthMeters (49, 1001), invalid surfaceType and invalid verifiedOnly', async () => {
    const invalidDto = plainToInstance(CreateTrackDto, {
      name: 'A',
      city: ' ',
      lengthMeters: 49,
      surfaceType: 'GRASS',
    });

    const errors = await validate(invalidDto);
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['name', 'city', 'lengthMeters', 'surfaceType']),
    );

    const tooLongMeters = plainToInstance(CreateTrackDto, {
      name: 'Pista Larga',
      city: 'Bogotá',
      lengthMeters: 1001,
    });
    expect((await validate(tooLongMeters)).map((e) => e.property)).toContain(
      'lengthMeters',
    );

    const nonStringTypes = plainToInstance(CreateTrackDto, {
      name: 123,
      city: 456,
    });
    expect(await validate(nonStringTypes)).toHaveLength(2);

    const invalidQuery = plainToInstance(ListTracksQueryDto, {
      verifiedOnly: 'yes',
    });
    expect((await validate(invalidQuery)).map((e) => e.property)).toContain(
      'verifiedOnly',
    );
  });
});
