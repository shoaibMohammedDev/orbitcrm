import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { resolve } from "node:path";

import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { LoggerModule } from "nestjs-pino";

import { AiModule } from "./ai/ai.module";
import { PermissionsGuard } from "./common/authorization/guards/permissions.guard";
import { SessionAuthGuard } from "./common/auth/session-auth.guard";
import { AuthErrorFilter } from "./common/errors/auth-error.filter";
import { RlsContextInterceptor } from "./common/interceptors/rls-context.interceptor";
import { PlatformModule } from "./common/platform.module";
import { CsrfGuard } from "./common/security/csrf.guard";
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
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: {
          autoLogging: { ignore: (request) => request.url?.startsWith("/api/v1/health") ?? false },
          genReqId: (request: IncomingMessage & { requestId?: string; id?: string }) =>
            request.requestId ?? request.id ?? randomUUID(),
          level: config.get<string>("LOG_LEVEL") ?? "info",
          redact: {
            censor: "[REDACTED]",
            paths: [
              "req.headers.authorization",
              "req.headers.cookie",
              "req.body.password",
              "req.body.confirmPassword",
              "req.body.token",
              "res.headers.set-cookie",
            ],
          },
        },
      }),
    }),
    ThrottlerModule.forRootAsync({
      inject: [ThrottlerRedisStorage],
      useFactory: (storage: ThrottlerRedisStorage) => ({
        errorMessage: "Too many requests. Please try again later.",
        getTracker: (request: Record<string, unknown>) => {
          const socket = request["socket"] as { remoteAddress?: string } | undefined;
          const ip =
            (typeof request["ip"] === "string" ? request["ip"] : socket?.remoteAddress) ??
            "unknown";
          const body = request["body"] as { email?: unknown } | undefined;
          const email =
            typeof body?.email === "string" ? body.email.trim().toLowerCase() : undefined;

          return email ? `${ip}|${email}` : ip;
        },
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
    AiModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: AuthErrorFilter },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: SessionAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    // Establishes the tenant context consumed by TenantPrisma for RLS-backed queries.
    { provide: APP_INTERCEPTOR, useClass: RlsContextInterceptor },
  ],
})
export class AppModule {}
