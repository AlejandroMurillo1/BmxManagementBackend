import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { OrganizationType } from '../../domain/enums/organization-type.enum';
import { CreateOrganizationDto } from './create-organization.dto';

describe('CreateOrganizationDto', () => {
  it('should accept valid CLUB or SELECTION payload', async () => {
    const dto = plainToInstance(CreateOrganizationDto, {
      name: 'Club BMX Antioquia',
      type: OrganizationType.CLUB,
      city: 'Medellín',
    });
    const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
    expect(errors).toHaveLength(0);
  });

  it('[IAM-DTO-06] should reject invalid organization type or 1-char name', async () => {
    const dto = plainToInstance(CreateOrganizationDto, {
      name: 'A',
      type: 'TEAM',
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toEqual(expect.arrayContaining(['name', 'type']));
  });
});
