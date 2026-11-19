import type { ConfigService } from "@nestjs/config";

import { AuthError } from "../../../common/auth/auth.error";
import { GoogleOAuthClient } from "./google-oauth.client";

function config(values: Record<string, string | undefined>): ConfigService {
  return {
    get: (key: string) => values[key],
  } as unknown as ConfigService;
}

describe("GoogleOAuthClient", () => {
  it("reports missing configuration and refuses to build an authorization URL", () => {
    const client = new GoogleOAuthClient(config({}));

    expect(client.isConfigured).toBe(false);
    try {
      client.createAuthorizationUrl({
        codeChallenge: "challenge",
        nonce: "nonce",
        state: "state",
      });
      throw new Error("Expected createAuthorizationUrl to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(AuthError);
      expect((error as AuthError).code).toBe("google_not_configured");
    }
  });

  it("builds a Google URL with PKCE, nonce, minimum scopes, and the exact callback", () => {
    const client = new GoogleOAuthClient(
      config({
        GOOGLE_CALLBACK_URL: "https://api.example.com/api/v1/auth/google/callback",
        GOOGLE_CLIENT_ID: "client-id",
        GOOGLE_CLIENT_SECRET: "client-secret",
      }),
    );

    const authorizationUrl = new URL(
      client.createAuthorizationUrl({
        codeChallenge: "challenge",
        nonce: "nonce-value",
        state: "state-value",
      }),
    );

    expect(client.isConfigured).toBe(true);
    expect(authorizationUrl.origin).toBe("https://accounts.google.com");
    expect(authorizationUrl.searchParams.get("client_id")).toBe("client-id");
    expect(authorizationUrl.searchParams.get("redirect_uri")).toBe(
      "https://api.example.com/api/v1/auth/google/callback",
    );
    expect(authorizationUrl.searchParams.get("response_type")).toBe("code");
    expect(authorizationUrl.searchParams.get("scope")).toBe("openid email profile");
    expect(authorizationUrl.searchParams.get("code_challenge")).toBe("challenge");
    expect(authorizationUrl.searchParams.get("code_challenge_method")).toBe("S256");
    expect(authorizationUrl.searchParams.get("nonce")).toBe("nonce-value");
    expect(authorizationUrl.searchParams.get("state")).toBe("state-value");
    expect(authorizationUrl.searchParams.get("access_type")).toBe("online");
  });
});
