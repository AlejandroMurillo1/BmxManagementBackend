import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { UnitOfWork } from '../../application/unit-of-work.port';
import { TransactionalEntityManager } from './transactional-entity-manager';

@Injectable()
export class TypeOrmUnitOfWork implements UnitOfWork {
  constructor(
    private readonly dataSource: DataSource,
    private readonly transactionalEntityManager: TransactionalEntityManager,
  ) {}

  async run<T>(work: () => Promise<T>): Promise<T> {
    const existing = this.transactionalEntityManager.getContext();

    if (existing) {
      const nextDepth = existing.depth + 1;
      const savepoint = `sp_${nextDepth}`;
      await existing.queryRunner.query(`SAVEPOINT ${savepoint}`);
      try {
        const result = await this.transactionalEntityManager.runWithContext(
          { queryRunner: existing.queryRunner, depth: nextDepth },
          work,
        );
        await existing.queryRunner.query(`RELEASE SAVEPOINT ${savepoint}`);
        return result;
      } catch (error) {
        await existing.queryRunner.query(`ROLLBACK TO SAVEPOINT ${savepoint}`);
        throw error;
      }
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      const result = await this.transactionalEntityManager.runWithContext(
        { queryRunner, depth: 0 },
        work,
      );
      await queryRunner.commitTransaction();
      return result;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
