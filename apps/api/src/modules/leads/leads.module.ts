import { Module } from "@nestjs/common";

import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { LeadsController } from "./leads.controller";
import { LeadsService } from "./leads.service";

@Module({
  controllers: [LeadsController],
  exports: [LeadsService],
  imports: [AuthModule],
  providers: [LeadsService, PermissionsGuard],
})
export class LeadsModule {}
