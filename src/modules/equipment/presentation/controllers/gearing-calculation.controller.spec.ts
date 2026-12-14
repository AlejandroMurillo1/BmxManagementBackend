import { Test } from '@nestjs/testing';
import { BikeSetupService } from '../../application/services/bike-setup.service';
import { GearingCalculationController } from './gearing-calculation.controller';

describe('GearingCalculationController', () => {
  let controller: GearingCalculationController;
  let service: jest.Mocked<Pick<BikeSetupService, 'calculateGearing'>>;

  beforeEach(async () => {
    service = {
      calculateGearing: jest.fn().mockResolvedValue({
        rolloutM: 4.11,
        gearInches: 51.55,
        gainRatio: 3.85,
      }),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [GearingCalculationController],
      providers: [{ provide: BikeSetupService, useValue: service }],
    }).compile();

    controller = moduleRef.get(GearingCalculationController);
  });

  it('[EQ-CTL-02] should delegate GET /equipment/gearing-calculations and map to ComputedGearingResponseDto', async () => {
    const query = {
      chainringTeeth: 43,
      rearCogTeeth: 16,
      rearTireId: '10000000-0000-4000-8000-000000000005',
      crankLengthMm: 170,
    };

    const result = await controller.calculate(query);
    expect(service.calculateGearing).toHaveBeenCalledWith(query);
    expect(result).toEqual({
      rolloutM: 4.11,
      gearInches: 51.55,
      gainRatio: 3.85,
    });
  });
});
