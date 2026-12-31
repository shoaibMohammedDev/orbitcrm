import { Inject, Injectable, Logger } from "@nestjs/common";
import type { PasswordAuthResponse } from "@orbitcrm/contracts";
import { AuthTokenType } from "@orbitcrm/database";
import { sanitizeRedirectPath, type LoginInput, type RegisterInput } from "@orbitcrm/validation";

import { AuthError } from "../../common/auth/auth.error";
import { AuthEmailService } from "../../common/email/auth-email.service";
import { AccountService } from "./account.service";
import { AuthAuditService } from "./auth-audit.service";
import {
  AuthTokenService,
  EMAIL_VERIFICATION_TTL_MS,
  PASSWORD_RESET_TTL_MS,
} from "./auth-token.service";
import { GoogleOAuthClient } from "./google/google-oauth.client";
import { LOGIN_ATTEMPT_LIMIT, LoginAttemptService, lockoutError } from "./login-attempt.service";
import { MFA_CHALLENGE_TTL_MS, MfaService } from "./mfa/mfa.service";
import { OAuthStateService } from "./oauth-state.service";
import { PasswordService } from "./password.service";
import {
  createCodeChallenge,
  safeEqual,
  type OAuthIntent,
  OAuthTransactionService,
} from "./oauth-transaction.service";
import { SessionService } from "./session.service";

export interface BeginGoogleInput {
  intent: OAuthIntent;
  linkUserId?: string;
  redirectPath: string;
}

export interface BeginGoogleResult {
  authorizationUrl: string;
  stateToken: string;
}

export interface CompleteGoogleInput {
  code: string;
  ipAddress?: string;
  sessionUserId?: string;
  state: string;
  userAgent?: string;
}

export type CompleteGoogleResult =
  | {
      intent: "link";
      redirectPath: string;
    }
  | {
      expiresAt: Date;
      intent: "login";
      redirectPath: string;
      requiresWorkspaceSelection: boolean;
      sessionToken: string;
    };

export interface RegisterWithPasswordInput extends RegisterInput {
  ipAddress?: string;
  userAgent?: string;
}

export interface LoginWithPasswordInput extends LoginInput {
  ipAddress?: string;
  userAgent?: string;
}

export type PasswordAuthResult = PasswordAuthResponse & { sessionToken: string };

export interface RegisterResult {
  redirectPath: string;
}

export interface MfaChallengeResult {
  challenge: string;
  mfaRequired: true;
}

export type LoginResult = PasswordAuthResult | MfaChallengeResult;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @Inject(AccountService) private readonly account: AccountService,
    @Inject(AuthAuditService) private readonly audit: AuthAuditService,
    @Inject(AuthEmailService) private readonly authEmails: AuthEmailService,
    @Inject(AuthTokenService) private readonly tokens: AuthTokenService,
    @Inject(GoogleOAuthClient) private readonly google: GoogleOAuthClient,
    @Inject(LoginAttemptService) private readonly loginAttempts: LoginAttemptService,
    @Inject(MfaService) private readonly mfa: MfaService,
    @Inject(OAuthStateService) private readonly oauthStates: OAuthStateService,
    @Inject(PasswordService) private readonly passwords: PasswordService,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(OAuthTransactionService) private readonly transactions: OAuthTransactionService,
  ) {}

  beginGoogle(input: BeginGoogleInput): BeginGoogleResult {
    if (!this.google.isConfigured) {
      throw new AuthError("google_not_configured", "Google authentication is not configured", 503);
    }

    if (input.intent === "link" && !input.linkUserId) {
      throw new AuthError("link_requires_sign_in", "Sign in before linking a Google account", 401);
    }

    const transaction = this.transactions.create({
      intent: input.intent,
      redirectPath: input.redirectPath,
      ...(input.linkUserId ? { linkUserId: input.linkUserId } : {}),
    });

    const stateToken = this.transactions.createState(transaction);

    return {
      authorizationUrl: this.google.createAuthorizationUrl({
        codeChallenge: createCodeChallenge(transaction.codeVerifier),
        nonce: transaction.nonce,
        state: stateToken,
      }),
      stateToken,
    };
  }

  async completeGoogle(input: CompleteGoogleInput): Promise<CompleteGoogleResult> {
    if (!input.code || input.code.length > 4096 || !input.state || input.state.length > 2048) {
      throw new AuthError("oauth_failed", "Google authorization response is invalid", 400);
    }

    const transaction = this.transactions.parseState(input.state);

    if (!transaction || !(await this.oauthStates.consume(input.state))) {
      throw new AuthError("invalid_oauth_state", "OAuth state validation failed", 400);
    }

    // A link intent must be completed by the same signed-in user who started it.
    if (transaction.intent === "link") {
      if (
        !input.sessionUserId ||
        !transaction.linkUserId ||
        input.sessionUserId !== transaction.linkUserId
      ) {
        throw new AuthError(
          "link_requires_sign_in",
          "Sign in before linking a Google account",
          401,
        );
      }
    }

    // All request and cookie validation happens before the code reaches Google.
    const profile = await this.google.exchangeCode(input.code, transaction.codeVerifier);

    if (!profile.nonce || !safeEqual(transaction.nonce, profile.nonce)) {
      throw new AuthError(
        "invalid_google_identity",
        "Google identity nonce validation failed",
        401,
      );
    }

    if (transaction.intent === "link") {
      await this.account.linkGoogleIdentity(input.sessionUserId as string, profile);
      void this.audit.security({
        action: "auth.google_link",
        actorId: input.sessionUserId as string,
      });

      return {
        intent: "link",
        redirectPath: sanitizeRedirectPath(transaction.redirectPath),
      };
    }

    const { userId } = await this.account.resolveGoogleLogin(profile);
    await this.account.ensurePersonalWorkspace(userId, profile);

    const created = await this.sessions.create(userId, {
      ...(input.ipAddress ? { ipAddress: input.ipAddress } : {}),
      ...(input.userAgent ? { userAgent: input.userAgent } : {}),
    });

    void this.audit.security({ action: "auth.google_login", actorId: userId });

    const requiresWorkspaceSelection =
      created.session.memberships.length > 1 && created.session.activeWorkspace === null;

    return {
      expiresAt: created.expiresAt,
      intent: "login",
      redirectPath: requiresWorkspaceSelection
        ? "/select-workspace"
        : sanitizeRedirectPath(transaction.redirectPath),
      requiresWorkspaceSelection,
      sessionToken: created.token,
    };
  }

  async registerWithPassword(input: RegisterWithPasswordInput): Promise<RegisterResult> {
    const passwordHash = await this.passwords.hash(input.password);
    const { userId } = await this.account.registerWithPassword({
      email: input.email,
      name: input.name,
      passwordHash,
    });

    void this.audit.security({ action: "auth.register", actorId: userId });

    return { redirectPath: "/login" };
  }

  async loginWithPassword(input: LoginWithPasswordInput): Promise<LoginResult> {
    await this.loginAttempts.assertNotLocked(input.email);

    const user = await this.account.findPasswordUser(input.email);

    if (!user?.passwordHash || !(await this.passwords.verify(input.password, user.passwordHash))) {
      const attempts = await this.loginAttempts.recordFailure(input.email);

      if (attempts >= LOGIN_ATTEMPT_LIMIT) {
        throw lockoutError();
      }

      throw new AuthError("invalid_credentials", "The email or password is incorrect", 401);
    }

    await this.loginAttempts.clear(input.email);

    if (this.passwords.needsRehash(user.passwordHash)) {
      await this.account.setPasswordHash(user.id, await this.passwords.hash(input.password));
    }

    await this.account.ensurePersonalWorkspace(user.id, user);

    if (await this.mfa.isEnabled(user.id)) {
      const challenge = await this.tokens.issue(
        user.id,
        AuthTokenType.MFA_CHALLENGE,
        MFA_CHALLENGE_TTL_MS,
      );

      return { challenge, mfaRequired: true };
    }

    void this.audit.security({ action: "auth.login", actorId: user.id });

    return this.createPasswordSession(user.id, this.sessionContext(input));
  }

  async completeMfa(input: {
    challenge: string;
    code?: string | undefined;
    ipAddress?: string | undefined;
    recoveryCode?: string | undefined;
    userAgent?: string | undefined;
  }): Promise<PasswordAuthResult> {
    const userId = await this.tokens.consume(input.challenge, AuthTokenType.MFA_CHALLENGE);

    if (!userId) {
      throw new AuthError("mfa_required", "The MFA challenge expired. Sign in again", 401);
    }

    if (input.code) {
      await this.mfa.verify(userId, input.code);
    } else if (input.recoveryCode) {
      await this.mfa.useRecoveryCode(userId, input.recoveryCode);
    } else {
      throw new AuthError("mfa_invalid_code", "An authenticator or recovery code is required", 400);
    }

    const result = await this.createPasswordSession(userId, this.sessionContext(input));
    void this.audit.security({
      action: "auth.mfa_verified",
      actorId: userId,
      metadata: { method: input.code ? "authenticator" : "recovery_code" },
    });

    return result;
  }

  async requestPasswordReset(email: string): Promise<void> {
    this.assertEmailConfigured();

    const user = await this.account.findPasswordUser(email);

    // Always return the same result so callers cannot enumerate registered addresses.
    if (!user) {
      return;
    }

    const token = await this.tokens.issue(
      user.id,
      AuthTokenType.PASSWORD_RESET,
      PASSWORD_RESET_TTL_MS,
    );

    try {
      await this.authEmails.sendPasswordReset(user.email, token);
    } catch {
      throw new AuthError("email_delivery_failed", "The reset email could not be sent", 502);
    }
  }

  async resetPassword(token: string, password: string): Promise<void> {
    const userId = await this.tokens.consume(token, AuthTokenType.PASSWORD_RESET);

    if (!userId) {
      throw new AuthError("invalid_reset_token", "The reset link is invalid or has expired", 400);
    }

    const passwordHash = await this.passwords.hash(password);
    await this.account.setPasswordHash(userId, passwordHash);
    await this.sessions.revokeAllForUser(userId);
    void this.audit.security({ action: "auth.password_reset", actorId: userId });
  }

  async requestEmailVerification(email: string): Promise<void> {
    this.assertEmailConfigured();

    const user = await this.account.findUserForVerification(email);

    if (!user || user.emailVerifiedAt) {
      return;
    }

    const token = await this.tokens.issue(
      user.id,
      AuthTokenType.EMAIL_VERIFICATION,
      EMAIL_VERIFICATION_TTL_MS,
    );

    try {
      await this.authEmails.sendEmailVerification(user.email, token);
    } catch {
      throw new AuthError("email_delivery_failed", "The verification email could not be sent", 502);
    }
  }

  async verifyEmail(token: string): Promise<void> {
    const userId = await this.tokens.consumeEmailVerification(token);

    if (!userId) {
      throw new AuthError(
        "invalid_verification_token",
        "The verification link is invalid or has expired",
        400,
      );
    }

    void this.audit.security({ action: "auth.email_verified", actorId: userId });
  }

  private assertEmailConfigured(): void {
    if (!this.authEmails.configured) {
      throw new AuthError("email_not_configured", "Email delivery is not configured", 503);
    }
  }

  private sessionContext(input: {
    ipAddress?: string | undefined;
    userAgent?: string | undefined;
  }): {
    ipAddress?: string;
    userAgent?: string;
  } {
    return {
      ...(input.ipAddress ? { ipAddress: input.ipAddress } : {}),
      ...(input.userAgent ? { userAgent: input.userAgent } : {}),
    };
  }

  private async createPasswordSession(
    userId: string,
    context: { ipAddress?: string; userAgent?: string },
  ): Promise<PasswordAuthResult> {
    const created = await this.sessions.create(userId, context);
    const requiresWorkspaceSelection =
      created.session.memberships.length > 1 && created.session.activeWorkspace === null;

    return {
      ...this.sessions.toContract(created.session),
      redirectPath: requiresWorkspaceSelection ? "/select-workspace" : "/dashboard",
      sessionToken: created.token,
    };
  }
}
