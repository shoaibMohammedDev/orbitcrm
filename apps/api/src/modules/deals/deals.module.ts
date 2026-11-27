import { Module } from "@nestjs/common";

import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { PipelinesModule } from "../pipelines/pipelines.module";
import { DealsController } from "./deals.controller";
import { DealsService } from "./deals.service";

@Module({
  controllers: [DealsController],
  exports: [DealsService],
  imports: [AuthModule, PipelinesModule],
  providers: [DealsService, PermissionsGuard],
})
export class DealsModule {}
