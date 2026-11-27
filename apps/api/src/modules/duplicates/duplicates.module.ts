import { Module } from "@nestjs/common";

import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { DuplicatesController } from "./duplicates.controller";
import { DuplicatesService } from "./duplicates.service";

@Module({
  controllers: [DuplicatesController],
  imports: [AuthModule],
  providers: [DuplicatesService, PermissionsGuard],
})
export class DuplicatesModule {}
