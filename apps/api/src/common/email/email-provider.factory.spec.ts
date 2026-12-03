import type { ConfigService } from "@nestjs/config";

import { createEmailProvider } from "./email-provider.factory";
import { GmailApiEmailProvider } from "./providers/gmail-api-email.provider";
import { SmtpEmailProvider } from "./providers/smtp-email.provider";
import { createGmailApiClient } from "./providers/gmail-api.client";

jest.mock("./providers/gmail-api.client", () => ({
  createGmailApiClient: jest.fn(),
}));

function config(values: Record<string, string>): ConfigService {
  return {
    get: jest.fn((key: string) => values[key]),
  } as unknown as ConfigService;
}

describe("createEmailProvider", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(createGmailApiClient).mockReturnValue(null);
  });

  it("defaults to the SMTP provider", () => {
    const provider = createEmailProvider(config({}));

    expect(provider).toBeInstanceOf(SmtpEmailProvider);
    expect(provider.name).toBe("smtp");
    expect(createGmailApiClient).not.toHaveBeenCalled();
  });

  it("selects the Gmail provider when configured", () => {
    const client = {
      ensureAccessToken: jest.fn().mockResolvedValue(undefined),
      sendRaw: jest.fn().mockResolvedValue("message-id"),
    };
    jest.mocked(createGmailApiClient).mockReturnValue(client);

    const provider = createEmailProvider(config({ EMAIL_PROVIDER: "gmail" }));

    expect(provider).toBeInstanceOf(GmailApiEmailProvider);
    expect(provider.configured).toBe(true);
    expect(createGmailApiClient).toHaveBeenCalledTimes(1);
  });

  it("rejects an unknown provider name", () => {
    expect(() => createEmailProvider(config({ EMAIL_PROVIDER: "other" }))).toThrow(
      "Unsupported EMAIL_PROVIDER",
    );
  });
});
