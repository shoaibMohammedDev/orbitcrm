import { Module } from "@nestjs/common";

import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { InvitationsController } from "./invitations.controller";
import { InvitationsService } from "./invitations.service";

@Module({
  controllers: [InvitationsController],
  exports: [InvitationsService],
  imports: [AuthModule],
  providers: [InvitationsService, PermissionsGuard],
})
export class InvitationsModule {}
