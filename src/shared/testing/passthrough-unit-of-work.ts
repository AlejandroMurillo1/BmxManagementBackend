import type { UnitOfWork } from '../application/unit-of-work.port';

export class PassthroughUnitOfWork implements UnitOfWork {
  async run<T>(work: () => Promise<T>): Promise<T> {
    return work();
  }
}
