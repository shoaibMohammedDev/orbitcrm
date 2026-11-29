import { Module } from "@nestjs/common";

import { AuditService } from "../../common/audit/audit.service";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { PipelinesModule } from "../pipelines/pipelines.module";
import { LeadsController } from "./leads.controller";
import { LeadsService } from "./leads.service";

@Module({
  controllers: [LeadsController],
  exports: [LeadsService],
  imports: [AuthModule, NotificationsModule, PipelinesModule],
  providers: [LeadsService, PermissionsGuard, AuditService],
})
export class LeadsModule {}
