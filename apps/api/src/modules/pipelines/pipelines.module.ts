import { Module } from "@nestjs/common";

import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { PipelinesController } from "./pipelines.controller";
import { PipelinesService } from "./pipelines.service";

@Module({
  controllers: [PipelinesController],
  exports: [PipelinesService],
  imports: [AuthModule],
  providers: [PipelinesService, PermissionsGuard],
})
export class PipelinesModule {}
