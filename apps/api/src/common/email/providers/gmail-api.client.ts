import type { ConfigService } from "@nestjs/config";
import { gmail_v1 } from "@googleapis/gmail";
import { OAuth2Client } from "google-auth-library";

import { EmailDeliveryError } from "../email-provider.interface";

export const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";

// Hard ceiling for every Gmail API and OAuth token-refresh HTTP call. Without it a hung
// connection waits forever (gaxios has no default timeout). Overridable via
// GMAIL_REQUEST_TIMEOUT_MS.
export const DEFAULT_GMAIL_REQUEST_TIMEOUT_MS = 15_000;

export interface GmailCredentials {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}

export interface GmailApiClient {
  ensureAccessToken(): Promise<void>;
  sendRaw(raw: string): Promise<string | undefined>;
}

export function getGmailCredentials(config: ConfigService): GmailCredentials | null {
  const clientId = config.get<string>("GMAIL_CLIENT_ID");
  const clientSecret = config.get<string>("GMAIL_CLIENT_SECRET");
  const refreshToken = config.get<string>("GMAIL_REFRESH_TOKEN");

  if (!clientId || !clientSecret || !refreshToken) {
    return null;
  }

  return { clientId, clientSecret, refreshToken };
}

export function createGmailApiClient(
  config: ConfigService,
  timeoutMs = DEFAULT_GMAIL_REQUEST_TIMEOUT_MS,
): GmailApiClient | null {
  const credentials = getGmailCredentials(config);

  if (!credentials) {
    return null;
  }

  // The stored refresh token is exchanged for short-lived access tokens automatically.
  const auth = new OAuth2Client({
    clientId: credentials.clientId,
    clientSecret: credentials.clientSecret,
    transporterOptions: { timeout: timeoutMs },
  });
  auth.setCredentials({
    refresh_token: credentials.refreshToken,
    scope: GMAIL_SEND_SCOPE,
  });
  const gmail = new gmail_v1.Gmail({ auth, timeout: timeoutMs });

  return {
    async ensureAccessToken(): Promise<void> {
      const token = await auth.getAccessToken();
      if (!token.token) {
        throw new EmailDeliveryError("gmail", "Gmail access token is unavailable");
      }
    },
    async sendRaw(raw: string): Promise<string | undefined> {
      const response = await gmail.users.messages.send({
        requestBody: { raw },
        userId: "me",
      });
      return response.data.id ?? undefined;
    },
  };
}
