import { Module } from "@nestjs/common";

import { AuditService } from "../../common/audit/audit.service";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { TasksController } from "./tasks.controller";
import { TasksService } from "./tasks.service";

@Module({
  controllers: [TasksController],
  imports: [AuthModule],
  providers: [TasksService, PermissionsGuard, AuditService],
})
export class TasksModule {}
