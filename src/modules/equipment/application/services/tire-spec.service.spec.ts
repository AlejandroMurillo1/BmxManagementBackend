import type { TireSpecRepository } from '../../domain/repositories/tire-spec.repository.interface';
import { aTireSpec, aTireSpec24 } from '../../testing/equipment.fixtures';
import { TireSpecService } from './tire-spec.service';

function setup() {
  const tireSpecRepo: jest.Mocked<TireSpecRepository> = {
    findById: jest.fn(),
    findByIds: jest.fn(),
    list: jest.fn(),
  };

  const service = new TireSpecService(tireSpecRepo);
  return { service, tireSpecRepo };
}

describe('TireSpecService', () => {
  it('[EQ-TS-01] should list all or sizeLabel-filtered tire specs mapped to TireSpecView', async () => {
    const { service, tireSpecRepo } = setup();
    const tire20 = aTireSpec();
    const tire24 = aTireSpec24();

    tireSpecRepo.list.mockResolvedValueOnce([tire20, tire24]);
    const all = await service.list();
    expect(tireSpecRepo.list).toHaveBeenCalledWith(undefined);
    expect(all).toEqual([tire20.toSnapshot(), tire24.toSnapshot()]);

    tireSpecRepo.list.mockResolvedValueOnce([tire20]);
    const filtered = await service.list({ sizeLabel: '20 x 1.75' });
    expect(tireSpecRepo.list).toHaveBeenCalledWith({ sizeLabel: '20 x 1.75' });
    expect(filtered).toEqual([tire20.toSnapshot()]);
  });

  it('[EQ-TS-02] should return empty array when filter matches no tire specs', async () => {
    const { service, tireSpecRepo } = setup();
    tireSpecRepo.list.mockResolvedValue([]);

    const empty = await service.list({ sizeLabel: '20 x 2.10' });
    expect(empty).toEqual([]);
  });
});
