import { Injectable } from '@nestjs/common';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { SessionAttendance } from '../../../domain/entities/session-attendance.entity';
import type { SessionAttendanceRepository } from '../../../domain/repositories/session-attendance.repository.interface';
import { SessionAttendanceOrmEntity } from '../entities/session-attendance.orm-entity';
import { SessionAttendanceMapper } from '../mappers/session-attendance.mapper';

@Injectable()
export class TypeOrmSessionAttendanceRepository implements SessionAttendanceRepository {
  constructor(private readonly tem: TransactionalEntityManager) {}

  async findBySessionAndAthlete(
    sessionId: string,
    athleteId: string,
  ): Promise<SessionAttendance | null> {
    const orm = await this.tem.getManager().findOne(SessionAttendanceOrmEntity, {
      where: { sessionId, athleteId },
    });
    return orm ? SessionAttendanceMapper.toDomain(orm) : null;
  }

  async listBySession(sessionId: string): Promise<SessionAttendance[]> {
    const rows = await this.tem.getManager().find(SessionAttendanceOrmEntity, {
      where: { sessionId },
      order: { athleteId: 'ASC', id: 'ASC' },
    });
    return rows.map((row) => SessionAttendanceMapper.toDomain(row));
  }

  async save(attendance: SessionAttendance): Promise<void> {
    await this.tem
      .getManager()
      .save(SessionAttendanceOrmEntity, SessionAttendanceMapper.toOrm(attendance));
  }

  async saveMany(attendances: readonly SessionAttendance[]): Promise<void> {
    if (attendances.length === 0) {
      return;
    }

    const ormRows = attendances.map((att) => SessionAttendanceMapper.toOrm(att));
    await this.tem.getManager().save(SessionAttendanceOrmEntity, ormRows);
  }
}
