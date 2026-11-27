import { Module } from "@nestjs/common";

import { EmailService } from "../../common/email/email.service";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { NotificationsController } from "./notifications.controller";
import { NotificationsService } from "./notifications.service";

@Module({
  controllers: [NotificationsController],
  exports: [NotificationsService],
  imports: [AuthModule],
  providers: [NotificationsService, PermissionsGuard, EmailService],
})
export class NotificationsModule {}
