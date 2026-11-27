import { resolve } from "node:path";

import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";

import { PermissionsGuard } from "./common/authorization/guards/permissions.guard";
import { SessionAuthGuard } from "./common/auth/session-auth.guard";
import { AuthErrorFilter } from "./common/errors/auth-error.filter";
import { PlatformModule } from "./common/platform.module";
import { ThrottlerRedisStorage } from "./infrastructure/cache/throttler-redis.storage";
import { PrismaModule } from "./infrastructure/database/prisma.module";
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
 * The global exception filter, the throttler guard, and the throttler configuration are
 * registered here, so feature modules inherit them without local declarations.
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
    ThrottlerModule.forRootAsync({
      inject: [ThrottlerRedisStorage],
      useFactory: (storage: ThrottlerRedisStorage) => ({
        errorMessage: "Too many requests. Please try again later.",
        storage,
        throttlers: [
          { limit: 10, name: "auth", setHeaders: true, ttl: 60_000 },
          { blockDuration: 60_000, limit: 5, name: "contact", setHeaders: true, ttl: 600_000 },
        ],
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
  ],
  providers: [
    { provide: APP_FILTER, useClass: AuthErrorFilter },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: SessionAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
