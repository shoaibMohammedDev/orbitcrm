import { resolve } from "node:path";

import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { LoggerModule } from "nestjs-pino";

import { AiModule } from "./ai/ai.module";
import { PermissionsGuard } from "./common/authorization/guards/permissions.guard";
import { SessionAuthGuard } from "./common/auth/session-auth.guard";
import { AuthErrorFilter } from "./common/errors/auth-error.filter";
import { RlsContextInterceptor } from "./common/interceptors/rls-context.interceptor";
import { buildPinoHttpConfig } from "./common/observability/logger-config";
import { PlatformModule } from "./common/platform.module";
import { CsrfGuard } from "./common/security/csrf.guard";
import { UpstashRatelimitGuard } from "./common/guards/upstash-ratelimit.guard";
import { PrismaModule } from "./infrastructure/database/prisma.module";
import { RedisModule } from "./infrastructure/redis/redis.module";
import { validateEnv } from "./config/env";
import { HealthModule } from "./health/health.module";
import { AccountModule } from "./modules/account/account.module";
import { ActivitiesModule } from "./modules/activities/activities.module";
import { TasksModule } from "./modules/tasks/tasks.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { TeamsModule } from "./modules/teams/teams.module";
import { AuditModule } from "./modules/audit/audit.module";
import { ReportsModule } from "./modules/reports/reports.module";
import { CustomFieldsModule } from "./modules/custom-fields/custom-fields.module";
import { DuplicatesModule } from "./modules/duplicates/duplicates.module";
import { ImportsModule } from "./modules/imports/imports.module";
import { IntegrationsModule } from "./modules/integrations/integrations.module";
import { SearchModule } from "./modules/search/search.module";
import { ContactModule } from "./modules/contact/contact.module";
import { AuthModule } from "./modules/auth/auth.module";
import { CompaniesModule } from "./modules/companies/companies.module";
import { ContactsModule } from "./modules/contacts/contacts.module";
import { InvitationsModule } from "./modules/invitations/invitations.module";
import { PipelinesModule } from "./modules/pipelines/pipelines.module";
import { LeadsModule } from "./modules/leads/leads.module";
import { DealsModule } from "./modules/deals/deals.module";
import { WorkspacesModule } from "./modules/workspaces/workspaces.module";

/*
 * The global exception filter and the security guards (session auth, CSRF, Upstash rate limiting,
 * permissions) are registered here, so feature modules inherit them without local declarations.
 * Session auth must run before rate limiting: the limiter keys authenticated requests by session id
 * instead of IP, so users behind a shared NAT do not exhaust each other's buckets. Rate limiting is
 * backed by Upstash Redis (@upstash/ratelimit) for distributed/serverless use.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      cache: true,
      envFilePath: [resolve(process.cwd(), "../../.env"), resolve(process.cwd(), ".env")],
      isGlobal: true,
      validate: validateEnv,
    }),
    PlatformModule,
    PrismaModule,
    RedisModule,
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: buildPinoHttpConfig(config),
      }),
    }),
    HealthModule,
    AuthModule,
    AccountModule,
    CompaniesModule,
    ContactsModule,
    PipelinesModule,
    LeadsModule,
    DealsModule,
    WorkspacesModule,
    InvitationsModule,
    ActivitiesModule,
    TasksModule,
    NotificationsModule,
    TeamsModule,
    AuditModule,
    ReportsModule,
    CustomFieldsModule,
    DuplicatesModule,
    ImportsModule,
    IntegrationsModule,
    SearchModule,
    ContactModule,
    AiModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: AuthErrorFilter },
    { provide: APP_GUARD, useClass: SessionAuthGuard },
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: UpstashRatelimitGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    // Establishes the tenant context consumed by TenantPrisma for RLS-backed queries.
    { provide: APP_INTERCEPTOR, useClass: RlsContextInterceptor },
  ],
})
export class AppModule {}
