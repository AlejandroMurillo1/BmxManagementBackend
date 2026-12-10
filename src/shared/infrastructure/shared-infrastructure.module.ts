import { Global, Module } from '@nestjs/common';
import { UNIT_OF_WORK } from '../application/unit-of-work.port';
import { CLOCK, SystemClock } from '../domain/clock';
import { TransactionalEntityManager } from './typeorm/transactional-entity-manager';
import { TypeOrmUnitOfWork } from './typeorm/typeorm-unit-of-work';

@Global()
@Module({
  providers: [
    {
      provide: CLOCK,
      useClass: SystemClock,
    },
    TransactionalEntityManager,
    {
      provide: UNIT_OF_WORK,
      useClass: TypeOrmUnitOfWork,
    },
  ],
  exports: [CLOCK, UNIT_OF_WORK, TransactionalEntityManager],
})
export class SharedInfrastructureModule {}
