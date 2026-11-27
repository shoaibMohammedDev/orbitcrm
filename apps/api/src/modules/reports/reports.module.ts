import { Module } from "@nestjs/common";

import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { ReportsController } from "./reports.controller";
import { ReportsService } from "./reports.service";

@Module({
  controllers: [ReportsController],
  imports: [AuthModule],
  providers: [ReportsService, PermissionsGuard],
})
export class ReportsModule {}
