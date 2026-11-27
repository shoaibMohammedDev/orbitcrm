import { Module } from "@nestjs/common";

import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { ContactsController } from "./contacts.controller";
import { ContactsService } from "./contacts.service";

@Module({
  controllers: [ContactsController],
  exports: [ContactsService],
  imports: [AuthModule],
  providers: [ContactsService, PermissionsGuard],
})
export class ContactsModule {}
