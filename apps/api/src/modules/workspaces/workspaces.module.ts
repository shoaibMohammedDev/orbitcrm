import { Module } from "@nestjs/common";

import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { WorkspacesController } from "./workspaces.controller";
import { WorkspacesService } from "./workspaces.service";

@Module({
  controllers: [WorkspacesController],
  exports: [WorkspacesService],
  imports: [AuthModule],
  providers: [PermissionsGuard, WorkspacesService],
})
export class WorkspacesModule {}
