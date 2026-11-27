import { Module } from "@nestjs/common";

import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { AccountService } from "./account.service";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { GoogleOAuthClient } from "./google/google-oauth.client";
import { OAuthTransactionService } from "./oauth-transaction.service";
import { PasswordService } from "./password.service";
import { SessionService } from "./session.service";

@Module({
  controllers: [AuthController],
  exports: [PasswordService, SessionService],
  providers: [
    AccountService,
    AuthService,
    GoogleOAuthClient,
    OAuthTransactionService,
    PasswordService,
    PermissionsGuard,
    SessionAuthGuard,
    SessionService,
  ],
})
export class AuthModule {}
