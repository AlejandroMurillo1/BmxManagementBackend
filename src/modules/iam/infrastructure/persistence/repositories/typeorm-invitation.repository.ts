import { Injectable } from '@nestjs/common';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { Invitation } from '../../../domain/entities/invitation.entity';
import { InvitationStatus } from '../../../domain/enums/invitation-status.enum';
import type { MembershipRole } from '../../../domain/enums/membership-role.enum';
import type {
  InvitationRepository,
  UserInvitationItem,
} from '../../../domain/repositories/invitation.repository.interface';
import { InvitationOrmEntity } from '../entities/invitation.orm-entity';
import type { OrganizationOrmEntity } from '../entities/organization.orm-entity';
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

  async listByInvitedEmail(invitedEmail: string): Promise<UserInvitationItem[]> {
    const normalizedEmail = invitedEmail.trim().toLowerCase();
    const rows = await this.tem
      .getManager()
      .createQueryBuilder(InvitationOrmEntity, 'i')
      .innerJoinAndSelect('i.organization', 'o')
      .where('i.invitedEmail = :normalizedEmail', { normalizedEmail })
      .andWhere('o.isActive = true')
      .orderBy('i.createdAt', 'DESC')
      .addOrderBy('i.id', 'ASC')
      .getMany();

    return rows.map((row) => {
      const org = row.organization as OrganizationOrmEntity;
      return {
        invitation: InvitationMapper.toDomain(row),
        organizationName: org.name,
        organizationType: org.type,
        organizationCity: org.city,
      };
    });
  }

  async save(invitation: Invitation): Promise<void> {
    await this.tem
      .getManager()
      .save(InvitationOrmEntity, InvitationMapper.toOrm(invitation));
  }
}
