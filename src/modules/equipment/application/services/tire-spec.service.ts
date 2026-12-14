import { Inject, Injectable } from '@nestjs/common';
import {
  type ListTireSpecsFilter,
  TIRE_SPEC_REPOSITORY,
  type TireSpecRepository,
} from '../../domain/repositories/tire-spec.repository.interface';
import type { TireSpecView } from '../views/tire-spec.view';

@Injectable()
export class TireSpecService {
  constructor(
    @Inject(TIRE_SPEC_REPOSITORY)
    private readonly tireSpecRepo: TireSpecRepository,
  ) {}

  async list(filter?: ListTireSpecsFilter): Promise<TireSpecView[]> {
    const specs = await this.tireSpecRepo.list(filter);
    return specs.map((spec) => spec.toSnapshot());
  }
}
