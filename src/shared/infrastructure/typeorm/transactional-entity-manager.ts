import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager, type QueryRunner } from 'typeorm';

export interface TransactionContext {
  queryRunner: QueryRunner;
  depth: number;
}

@Injectable()
export class TransactionalEntityManager {
  private readonly storage = new AsyncLocalStorage<TransactionContext>();

  constructor(private readonly dataSource: DataSource) {}

  getContext(): TransactionContext | undefined {
    return this.storage.getStore();
  }

  getManager(): EntityManager {
    const ctx = this.storage.getStore();
    return ctx ? ctx.queryRunner.manager : this.dataSource.manager;
  }

  runWithContext<T>(context: TransactionContext, fn: () => Promise<T>): Promise<T> {
    return this.storage.run(context, fn);
  }
}
