import { Test } from '@nestjs/testing';
import { TireSpecService } from '../../application/services/tire-spec.service';
import { TireSpecController } from './tire-spec.controller';

describe('TireSpecController', () => {
  let controller: TireSpecController;
  let service: jest.Mocked<Pick<TireSpecService, 'list'>>;

  beforeEach(async () => {
    service = {
      list: jest.fn().mockResolvedValue([
        {
          id: '10000000-0000-4000-8000-000000000006',
          brand: 'Maxxis',
          model: 'Torch',
          sizeLabel: '20 x 1.75',
          effectiveCircumferenceMm: 1554.77,
          effectiveDiameterIn: 19.48,
          isSystemDefault: true,
        },
      ]),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [TireSpecController],
      providers: [{ provide: TireSpecService, useValue: service }],
    }).compile();

    controller = moduleRef.get(TireSpecController);
  });

  it('[EQ-CTL-01] should delegate GET /equipment/tire-specs with optional sizeLabel and map to TireSpecResponseDto[]', async () => {
    const all = await controller.list({});
    expect(service.list).toHaveBeenCalledWith(undefined);
    expect(all).toHaveLength(1);
    expect(all[0]?.brand).toBe('Maxxis');

    await controller.list({ sizeLabel: '20 x 1.75' });
    expect(service.list).toHaveBeenCalledWith({ sizeLabel: '20 x 1.75' });
  });
});
