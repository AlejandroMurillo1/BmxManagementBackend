import type { DataSource, EntityManager, QueryRunner } from 'typeorm';
import { TransactionalEntityManager } from './transactional-entity-manager';
import { TypeOrmUnitOfWork } from './typeorm-unit-of-work';

function createMocks() {
  const events: string[] = [];
  const txManager = { id: 'tx-manager' } as unknown as EntityManager;
  const defaultManager = { id: 'default-manager' } as unknown as EntityManager;

  const queryRunner = {
    manager: txManager,
    connect: jest.fn(async () => {
      events.push('connect');
    }),
    startTransaction: jest.fn(async () => {
      events.push('startTransaction');
    }),
    commitTransaction: jest.fn(async () => {
      events.push('commitTransaction');
    }),
    rollbackTransaction: jest.fn(async () => {
      events.push('rollbackTransaction');
    }),
    release: jest.fn(async () => {
      events.push('release');
    }),
    query: jest.fn(async (sql: string) => {
      events.push(`query:${sql}`);
    }),
  } as unknown as jest.Mocked<QueryRunner>;

  const dataSource = {
    manager: defaultManager,
    createQueryRunner: jest.fn(() => queryRunner),
  } as unknown as jest.Mocked<DataSource>;

  const tem = new TransactionalEntityManager(dataSource);
  const uow = new TypeOrmUnitOfWork(dataSource, tem);

  return { events, queryRunner, dataSource, tem, uow };
}

describe('TypeOrmUnitOfWork', () => {
  it('[SH-UOW-01] should connect, startTransaction, execute work, commitTransaction and release in order', async () => {
    const { events, uow } = createMocks();

    const result = await uow.run(async () => {
      events.push('work');
      return 42;
    });

    expect(result).toBe(42);
    expect(events).toEqual([
      'connect',
      'startTransaction',
      'work',
      'commitTransaction',
      'release',
    ]);
  });

  it('[SH-UOW-02] should rollbackTransaction, release and rethrow the original error when work throws', async () => {
    const { events, uow } = createMocks();
    const boom = new Error('work failed');

    await expect(
      uow.run(async () => {
        events.push('work');
        throw boom;
      }),
    ).rejects.toBe(boom);

    expect(events).toEqual([
      'connect',
      'startTransaction',
      'work',
      'rollbackTransaction',
      'release',
    ]);
  });

  it('[SH-UOW-05] should wrap nested run() calls in SAVEPOINT and RELEASE SAVEPOINT with a single outer commit', async () => {
    const { events, uow } = createMocks();

    const output = await uow.run(async () => {
      events.push('outer:before');
      const inner = await uow.run(async () => {
        events.push('inner:work');
        return 'ok';
      });
      events.push('outer:after');
      return inner;
    });

    expect(output).toBe('ok');
    expect(events).toEqual([
      'connect',
      'startTransaction',
      'outer:before',
      'query:SAVEPOINT sp_1',
      'inner:work',
      'query:RELEASE SAVEPOINT sp_1',
      'outer:after',
      'commitTransaction',
      'release',
    ]);
  });

  it('[SH-UOW-06] should ROLLBACK TO SAVEPOINT when nested run() throws while allowing outer transaction to catch and commit', async () => {
    const { events, uow } = createMocks();

    await uow.run(async () => {
      events.push('outer:insertA');
      await expect(
        uow.run(async () => {
          events.push('inner:insertB');
          throw new Error('inner rejected');
        }),
      ).rejects.toThrow('inner rejected');
      events.push('outer:continue');
    });

    expect(events).toEqual([
      'connect',
      'startTransaction',
      'outer:insertA',
      'query:SAVEPOINT sp_1',
      'inner:insertB',
      'query:ROLLBACK TO SAVEPOINT sp_1',
      'outer:continue',
      'commitTransaction',
      'release',
    ]);
  });

  it('[SH-UOW-07] should still execute release() in finally even if rollbackTransaction throws', async () => {
    const { queryRunner, uow } = createMocks();
    queryRunner.rollbackTransaction.mockRejectedValueOnce(new Error('rollback network drop'));

    await expect(
      uow.run(async () => {
        throw new Error('original failure');
      }),
    ).rejects.toThrow('rollback network drop');

    expect(queryRunner.release).toHaveBeenCalledTimes(1);
  });
});
