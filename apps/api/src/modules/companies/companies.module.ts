import { Module } from "@nestjs/common";

import { AuditService } from "../../common/audit/audit.service";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { CompaniesController } from "./companies.controller";
import { CompaniesService } from "./companies.service";

@Module({
  controllers: [CompaniesController],
  exports: [CompaniesService],
  imports: [AuthModule],
  providers: [CompaniesService, PermissionsGuard, AuditService],
})
export class CompaniesModule {}
