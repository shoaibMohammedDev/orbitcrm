import { Module } from "@nestjs/common";

import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { IntegrationsController } from "./integrations.controller";
import { IntegrationsService } from "./integrations.service";

@Module({
  controllers: [IntegrationsController],
  imports: [AuthModule],
  providers: [IntegrationsService, PermissionsGuard],
})
export class IntegrationsModule {}
