import type { TireSpec } from '../entities/tire-spec.entity';

export const TIRE_SPEC_REPOSITORY = Symbol('TIRE_SPEC_REPOSITORY');

export interface ListTireSpecsFilter {
  readonly sizeLabel?: string;
}

export interface TireSpecRepository {
  findById(id: string): Promise<TireSpec | null>;
  findByIds(ids: readonly string[]): Promise<TireSpec[]>;
  list(filter?: ListTireSpecsFilter): Promise<TireSpec[]>;
}
