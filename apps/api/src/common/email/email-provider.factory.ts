import type { ConfigService } from "@nestjs/config";

import type { EmailProvider } from "./email-provider.interface";
import { createGmailApiClient } from "./providers/gmail-api.client";
import { GmailApiEmailProvider } from "./providers/gmail-api-email.provider";
import { SmtpEmailProvider } from "./providers/smtp-email.provider";

export type EmailProviderName = "gmail" | "smtp";

export function createEmailProvider(config: ConfigService): EmailProvider {
  const selected = (config.get<string>("EMAIL_PROVIDER") ?? "smtp").trim().toLowerCase();

  if (selected === "smtp") {
    return new SmtpEmailProvider(config);
  }

  if (selected === "gmail") {
    return new GmailApiEmailProvider(
      createGmailApiClient(config, config.get<number>("GMAIL_REQUEST_TIMEOUT_MS")),
      config.get<string>("GMAIL_SENDER_EMAIL") ?? "",
    );
  }

  throw new Error(`Unsupported EMAIL_PROVIDER value: ${selected.slice(0, 32)}`);
}
