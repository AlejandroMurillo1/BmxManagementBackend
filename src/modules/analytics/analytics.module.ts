import { Module } from '@nestjs/common';
import { IamModule, OrgRoleGuard } from '../iam';
import { PhysicalModule } from '../physical';
import { AthleteAnalyticsService } from './application/services/athlete-analytics.service';
import { DashboardService } from './application/services/dashboard.service';
import { LeaderboardService } from './application/services/leaderboard.service';
import { ANALYTICS_QUERY_REPOSITORY } from './domain/repositories/analytics-query.repository.interface';
import { AttendanceRateCalculatorService } from './domain/services/attendance-rate-calculator.service';
import { RecoveryAnalyzerService } from './domain/services/recovery-analyzer.service';
import { PostgresAnalyticsQueryRepository } from './infrastructure/queries/postgres-analytics-query.repository';
import { AnalyticsController } from './presentation/controllers/analytics.controller';

@Module({
  imports: [IamModule, PhysicalModule],
  controllers: [AnalyticsController],
  providers: [
    {
      provide: ANALYTICS_QUERY_REPOSITORY,
      useClass: PostgresAnalyticsQueryRepository,
    },
    {
      provide: RecoveryAnalyzerService,
      useClass: RecoveryAnalyzerService,
    },
    {
      provide: AttendanceRateCalculatorService,
      useClass: AttendanceRateCalculatorService,
    },
    OrgRoleGuard,
    AthleteAnalyticsService,
    LeaderboardService,
    DashboardService,
  ],
})
export class AnalyticsModule {}
