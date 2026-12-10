import { Injectable } from '@nestjs/common';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { Invitation } from '../../../domain/entities/invitation.entity';
import { InvitationStatus } from '../../../domain/enums/invitation-status.enum';
import type { MembershipRole } from '../../../domain/enums/membership-role.enum';
import type { InvitationRepository } from '../../../domain/repositories/invitation.repository.interface';
import { InvitationOrmEntity } from '../entities/invitation.orm-entity';
import { InvitationMapper } from '../mappers/invitation.mapper';

@Injectable()
export class TypeOrmInvitationRepository implements InvitationRepository {
  constructor(private readonly tem: TransactionalEntityManager) {}

  async findById(id: string): Promise<Invitation | null> {
    const orm = await this.tem
      .getManager()
      .findOne(InvitationOrmEntity, { where: { id } });
    return orm ? InvitationMapper.toDomain(orm) : null;
  }

  async findByTokenHash(tokenHash: string): Promise<Invitation | null> {
    const orm = await this.tem
      .getManager()
      .findOne(InvitationOrmEntity, { where: { token: tokenHash } });
    return orm ? InvitationMapper.toDomain(orm) : null;
  }

  async findPending(
    organizationId: string,
    invitedEmail: string,
    targetRole: MembershipRole,
  ): Promise<Invitation | null> {
    const orm = await this.tem.getManager().findOne(InvitationOrmEntity, {
      where: {
        organizationId,
        invitedEmail: invitedEmail.trim().toLowerCase(),
        targetRole,
        status: InvitationStatus.PENDING,
      },
    });
    return orm ? InvitationMapper.toDomain(orm) : null;
  }

  async listByOrganization(
    organizationId: string,
    status?: InvitationStatus,
  ): Promise<Invitation[]> {
    const where = status ? { organizationId, status } : { organizationId };
    const rows = await this.tem.getManager().find(InvitationOrmEntity, {
      where,
      order: { createdAt: 'DESC', id: 'ASC' },
    });
    return rows.map((row) => InvitationMapper.toDomain(row));
  }

  async save(invitation: Invitation): Promise<void> {
    await this.tem
      .getManager()
      .save(InvitationOrmEntity, InvitationMapper.toOrm(invitation));
  }
}
