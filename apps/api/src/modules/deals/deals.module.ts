import { Module } from "@nestjs/common";

import { AuditService } from "../../common/audit/audit.service";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { PipelinesModule } from "../pipelines/pipelines.module";
import { DealsController } from "./deals.controller";
import { DealsService } from "./deals.service";

@Module({
  controllers: [DealsController],
  exports: [DealsService],
  imports: [AuthModule, NotificationsModule, PipelinesModule],
  providers: [DealsService, PermissionsGuard, AuditService],
})
export class DealsModule {}
