import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { CodeChallengeMethod, OAuth2Client } from "google-auth-library";

import { AuthError } from "../../../common/auth/auth.error";
import { getGoogleConfig, type GoogleConfig } from "../../../config/env";
import type { GoogleIdentityProfile } from "./google-profile";

export interface GoogleAuthorizationInput {
  codeChallenge: string;
  nonce: string;
  state: string;
}

function oauthFailureReason(error: unknown): string {
  if (!(error instanceof Error)) {
    return "unknown error";
  }

  const reason = error.message.replace(/[^A-Za-z0-9 _:.,-]/g, "").slice(0, 200);
  return reason || error.name;
}

@Injectable()
export class GoogleOAuthClient {
  private readonly logger = new Logger(GoogleOAuthClient.name);
  private readonly config: GoogleConfig | null;
  private readonly client: OAuth2Client | null;

  constructor(@Inject(ConfigService) config: ConfigService) {
    this.config = getGoogleConfig(config);
    this.client = this.config
      ? new OAuth2Client({
          clientId: this.config.clientId,
          clientSecret: this.config.clientSecret,
          redirectUri: this.config.callbackUrl,
        })
      : null;
  }

  get isConfigured(): boolean {
    return this.client !== null;
  }

  createAuthorizationUrl(input: GoogleAuthorizationInput): string {
    if (!this.client) {
      throw new AuthError("google_not_configured", "Google authentication is not configured", 503);
    }

    // S256 PKCE and the nonce bind the authorization request to the transaction that created it.
    return this.client.generateAuthUrl({
      access_type: "online",
      code_challenge: input.codeChallenge,
      code_challenge_method: CodeChallengeMethod.S256,
      nonce: input.nonce,
      prompt: "select_account",
      scope: ["openid", "email", "profile"],
      state: input.state,
    });
  }

  async exchangeCode(code: string, codeVerifier: string): Promise<GoogleIdentityProfile> {
    if (!this.client || !this.config) {
      throw new AuthError("google_not_configured", "Google authentication is not configured", 503);
    }

    let idToken: string | null | undefined;

    try {
      const response = await this.client.getToken({
        code,
        codeVerifier,
        redirect_uri: this.config.callbackUrl,
      });
      idToken = response.tokens.id_token;
    } catch (error) {
      // Log a sanitised upstream reason for operators; never expose it to callers or log tokens.
      this.logger.warn(`Google token exchange failed: ${oauthFailureReason(error)}`);
      throw new AuthError("oauth_failed", "Google authorization could not be completed", 502);
    }

    if (!idToken) {
      throw new AuthError(
        "invalid_google_identity",
        "Google did not return a valid identity token",
        401,
      );
    }

    try {
      // Pinning the audience to our client ID rejects tokens issued for other OAuth clients.
      const ticket = await this.client.verifyIdToken({
        audience: this.config.clientId,
        idToken,
      });
      const payload = ticket.getPayload();

      // Only verified email addresses are accepted; the address is normalised before storage.
      if (
        !payload?.sub ||
        typeof payload.email !== "string" ||
        payload.email_verified !== true ||
        !payload.email
      ) {
        throw new AuthError("invalid_google_identity", "Google identity is not verified", 401);
      }

      return {
        avatarUrl: typeof payload.picture === "string" && payload.picture ? payload.picture : null,
        email: payload.email.trim().toLowerCase(),
        emailVerified: true,
        name: typeof payload.name === "string" && payload.name.trim() ? payload.name.trim() : null,
        nonce: typeof payload.nonce === "string" ? payload.nonce : null,
        providerAccountId: payload.sub,
      };
    } catch (error) {
      if (error instanceof AuthError) {
        throw error;
      }

      // Any other verification failure is reported with one generic identity error code.
      this.logger.warn(`Google ID token verification failed: ${oauthFailureReason(error)}`);
      throw new AuthError("invalid_google_identity", "Google identity could not be verified", 401);
    }
  }
}
