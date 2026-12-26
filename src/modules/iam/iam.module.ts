import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfigService } from '../../config/app-config.service';
import { IamFacade } from './application/iam.facade';
import { INVITATION_TOKEN_SERVICE } from './application/ports/invitation-token.port';
import { PASSWORD_HASHER } from './application/ports/password-hasher.port';
import { AccessControlService } from './application/services/access-control.service';
import { AthleteProfileService } from './application/services/athlete-profile.service';
import { AuthTokenService } from './application/services/auth-token.service';
import { AuthService } from './application/services/auth.service';
import { InvitationService } from './application/services/invitation.service';
import { MembershipService } from './application/services/membership.service';
import { OrganizationService } from './application/services/organization.service';
import { UserService } from './application/services/user.service';
import { ATHLETE_PROFILE_REPOSITORY } from './domain/repositories/athlete-profile.repository.interface';
import { INVITATION_REPOSITORY } from './domain/repositories/invitation.repository.interface';
import { MEMBERSHIP_REPOSITORY } from './domain/repositories/membership.repository.interface';
import { ORGANIZATION_REPOSITORY } from './domain/repositories/organization.repository.interface';
import { USER_REPOSITORY } from './domain/repositories/user.repository.interface';
import { AthleteReadScopeService } from './domain/services/athlete-read-scope.service';
import { RolePolicyService } from './domain/services/role-policy.service';
import { IAM_ORM_ENTITIES } from './infrastructure/persistence/entities';
import { TypeOrmAthleteProfileRepository } from './infrastructure/persistence/repositories/typeorm-athlete-profile.repository';
import { TypeOrmInvitationRepository } from './infrastructure/persistence/repositories/typeorm-invitation.repository';
import { TypeOrmMembershipRepository } from './infrastructure/persistence/repositories/typeorm-membership.repository';
import { TypeOrmOrganizationRepository } from './infrastructure/persistence/repositories/typeorm-organization.repository';
import { TypeOrmUserRepository } from './infrastructure/persistence/repositories/typeorm-user.repository';
import { Argon2PasswordHasher } from './infrastructure/security/argon2-password-hasher';
import { JwtStrategy } from './infrastructure/security/jwt.strategy';
import { Sha256InvitationTokenService } from './infrastructure/security/sha256-invitation-token.service';
import { AthleteProfileController } from './presentation/controllers/athlete-profile.controller';
import { AuthController } from './presentation/controllers/auth.controller';
import { InvitationController } from './presentation/controllers/invitation.controller';
import { MembershipController } from './presentation/controllers/membership.controller';
import { OrganizationController } from './presentation/controllers/organization.controller';
import { JwtAuthGuard } from './presentation/guards/jwt-auth.guard';
import { OrgRoleGuard } from './presentation/guards/org-role.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature(IAM_ORM_ENTITIES),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        secret: config.jwt.accessSecret,
        signOptions: {
          expiresIn: config.jwt.accessTtlSeconds,
        },
      }),
    }),
  ],
  controllers: [
    AuthController,
    AthleteProfileController,
    OrganizationController,
    InvitationController,
    MembershipController,
  ],
  providers: [
    { provide: USER_REPOSITORY, useClass: TypeOrmUserRepository },
    { provide: ATHLETE_PROFILE_REPOSITORY, useClass: TypeOrmAthleteProfileRepository },
    { provide: ORGANIZATION_REPOSITORY, useClass: TypeOrmOrganizationRepository },
    { provide: MEMBERSHIP_REPOSITORY, useClass: TypeOrmMembershipRepository },
    { provide: INVITATION_REPOSITORY, useClass: TypeOrmInvitationRepository },
    { provide: PASSWORD_HASHER, useClass: Argon2PasswordHasher },
    { provide: INVITATION_TOKEN_SERVICE, useClass: Sha256InvitationTokenService },
    { provide: RolePolicyService, useClass: RolePolicyService },
    { provide: AthleteReadScopeService, useClass: AthleteReadScopeService },
    AuthTokenService,
    AuthService,
    UserService,
    AthleteProfileService,
    OrganizationService,
    InvitationService,
    MembershipService,
    AccessControlService,
    IamFacade,
    JwtStrategy,
    OrgRoleGuard,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
  exports: [IamFacade],
})
export class IamModule {}
