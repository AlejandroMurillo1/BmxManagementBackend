import type { DataSource, EntityManager, QueryRunner } from 'typeorm';
import { TransactionalEntityManager } from './transactional-entity-manager';

describe('TransactionalEntityManager', () => {
  it('[SH-UOW-03] should return queryRunner.manager while executing inside runWithContext', async () => {
    const defaultManager = { tag: 'default' } as unknown as EntityManager;
    const txManager = { tag: 'tx' } as unknown as EntityManager;
    const dataSource = { manager: defaultManager } as unknown as DataSource;
    const queryRunner = { manager: txManager } as unknown as QueryRunner;

    const tem = new TransactionalEntityManager(dataSource);

    const observed = await tem.runWithContext({ queryRunner, depth: 1 }, async () => {
      return tem.getManager();
    });

    expect(observed).toBe(txManager);
    expect(tem.getContext()).toBeUndefined();
  });

  it('[SH-UOW-04] should return dataSource.manager when called outside any transaction context', () => {
    const defaultManager = { tag: 'default' } as unknown as EntityManager;
    const dataSource = { manager: defaultManager } as unknown as DataSource;

    const tem = new TransactionalEntityManager(dataSource);

    expect(tem.getManager()).toBe(defaultManager);
  });
});
