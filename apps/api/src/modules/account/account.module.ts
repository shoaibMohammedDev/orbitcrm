import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module";
import { AccountController } from "./account.controller";
import { AccountService } from "./account.service";

@Module({
  controllers: [AccountController],
  imports: [AuthModule],
  providers: [AccountService],
})
export class AccountModule {}
