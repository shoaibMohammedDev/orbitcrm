import { Global, Module } from "@nestjs/common";

import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { AccountService } from "./account.service";
import { AuthAuditService } from "./auth-audit.service";
import { AuthTokenService } from "./auth-token.service";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { GoogleOAuthClient } from "./google/google-oauth.client";
import { LoginAttemptService } from "./login-attempt.service";
import { MfaService } from "./mfa/mfa.service";
import { TotpService } from "./mfa/totp.service";
import { OAuthStateService } from "./oauth-state.service";
import { OAuthTransactionService } from "./oauth-transaction.service";
import { PasswordService } from "./password.service";
import { SessionService } from "./session.service";

// Global so controllers in other feature modules can resolve the guards they reference via
// @UseGuards (SessionAuthGuard needs SessionService) without importing AuthModule themselves.
@Global()
@Module({
  controllers: [AuthController],
  exports: [AuthAuditService, PasswordService, SessionService],
  providers: [
    AccountService,
    AuthAuditService,
    AuthService,
    AuthTokenService,
    GoogleOAuthClient,
    LoginAttemptService,
    MfaService,
    OAuthStateService,
    OAuthTransactionService,
    PasswordService,
    PermissionsGuard,
    SessionAuthGuard,
    SessionService,
    TotpService,
  ],
})
export class AuthModule {}
