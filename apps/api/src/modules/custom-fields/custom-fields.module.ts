import { Module } from "@nestjs/common";

import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { CustomFieldsController } from "./custom-fields.controller";
import { CustomFieldsService } from "./custom-fields.service";

@Module({
  controllers: [CustomFieldsController],
  imports: [AuthModule],
  providers: [CustomFieldsService, PermissionsGuard],
})
export class CustomFieldsModule {}
