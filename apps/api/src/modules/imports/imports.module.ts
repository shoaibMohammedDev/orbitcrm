import { Module } from "@nestjs/common";

import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { ImportsController } from "./imports.controller";
import { ImportsService } from "./imports.service";

@Module({
  controllers: [ImportsController],
  imports: [AuthModule],
  providers: [ImportsService, PermissionsGuard],
})
export class ImportsModule {}
