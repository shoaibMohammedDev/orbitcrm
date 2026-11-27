import { Module } from "@nestjs/common";

import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { AuditController } from "./audit.controller";
import { AuditServiceQueries } from "./audit.service";

@Module({
  controllers: [AuditController],
  imports: [AuthModule],
  providers: [AuditServiceQueries, PermissionsGuard],
})
export class AuditModule {}
