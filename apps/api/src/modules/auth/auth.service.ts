import { Inject, Injectable } from "@nestjs/common";
import type { PasswordAuthResponse } from "@orbitcrm/contracts";
import { sanitizeRedirectPath, type LoginInput, type RegisterInput } from "@orbitcrm/validation";

import { AuthError } from "../../common/auth/auth.error";
import { AccountService } from "./account.service";
import { GoogleOAuthClient } from "./google/google-oauth.client";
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
  transactionCookie: string;
}

export interface CompleteGoogleInput {
  code: string;
  ipAddress?: string;
  sessionUserId?: string;
  state: string;
  transactionCookie?: string;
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

@Injectable()
export class AuthService {
  constructor(
    @Inject(AccountService) private readonly account: AccountService,
    @Inject(GoogleOAuthClient) private readonly google: GoogleOAuthClient,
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

    return {
      authorizationUrl: this.google.createAuthorizationUrl({
        codeChallenge: createCodeChallenge(transaction.codeVerifier),
        nonce: transaction.nonce,
        state: transaction.state,
      }),
      transactionCookie: this.transactions.serialize(transaction),
    };
  }

  async completeGoogle(input: CompleteGoogleInput): Promise<CompleteGoogleResult> {
    if (!input.code || input.code.length > 4096 || !input.state || input.state.length > 256) {
      throw new AuthError("oauth_failed", "Google authorization response is invalid", 400);
    }

    // State is validated against the transaction carried in the cookie before the code is used.
    const transaction = this.transactions.parse(input.transactionCookie);

    if (!transaction || !safeEqual(transaction.state, input.state)) {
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

  async registerWithPassword(input: RegisterWithPasswordInput): Promise<PasswordAuthResult> {
    const passwordHash = await this.passwords.hash(input.password);
    const { userId } = await this.account.registerWithPassword({
      email: input.email,
      name: input.name,
      passwordHash,
    });

    return this.createPasswordSession(userId, this.sessionContext(input));
  }

  async loginWithPassword(input: LoginWithPasswordInput): Promise<PasswordAuthResult> {
    const user = await this.account.findPasswordUser(input.email);

    if (!user?.passwordHash || !(await this.passwords.verify(input.password, user.passwordHash))) {
      throw new AuthError("invalid_credentials", "The email or password is incorrect", 401);
    }

    await this.account.ensurePersonalWorkspace(user.id, user);

    return this.createPasswordSession(user.id, this.sessionContext(input));
  }

  private sessionContext(input: RegisterWithPasswordInput | LoginWithPasswordInput): {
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
