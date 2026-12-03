import { EmailDeliveryError, type EmailMessage } from "../email-provider.interface";
import type { GmailApiClient } from "./gmail-api.client";
import { buildRawMessage, GmailApiEmailProvider } from "./gmail-api-email.provider";

function message(overrides: Partial<EmailMessage> = {}): EmailMessage {
  return {
    from: "",
    subject: "Verify your OrbitCRM email address",
    text: "Verify your email. https://app.example.com/verify-email?token=abc",
    to: "person@example.com",
    ...overrides,
  };
}

function client(): GmailApiClient {
  return {
    ensureAccessToken: jest.fn().mockResolvedValue(undefined),
    sendRaw: jest.fn().mockResolvedValue("gmail-message-id"),
  };
}

describe("GmailApiEmailProvider", () => {
  it("builds a base64url RFC 2822 message with text and html parts", () => {
    const raw = buildRawMessage(message({ html: "<p>Verify</p>" }), "no-reply@example.com");
    const decoded = Buffer.from(raw, "base64url").toString("utf8");

    expect(raw).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decoded).toContain("From: no-reply@example.com");
    expect(decoded).toContain("To: person@example.com");
    expect(decoded).toContain("Content-Type: multipart/alternative");
    expect(decoded).toContain(Buffer.from("<p>Verify</p>", "utf8").toString("base64"));
    expect(decoded).toContain(
      Buffer.from("Verify your email. https://app.example.com/verify-email?token=abc").toString(
        "base64",
      ),
    );
  });

  it("delivers through the Gmail client and returns the provider message id", async () => {
    const api = client();
    const provider = new GmailApiEmailProvider(api, "no-reply@example.com");

    await expect(provider.send(message())).resolves.toEqual({
      accepted: true,
      providerMessageId: "gmail-message-id",
    });

    expect(api.ensureAccessToken).toHaveBeenCalledTimes(1);
    expect(api.sendRaw).toHaveBeenCalledWith(expect.any(String));
  });

  it("rejects invalid recipients before using the API", async () => {
    const api = client();
    const provider = new GmailApiEmailProvider(api, "no-reply@example.com");

    await expect(provider.send(message({ to: "not-an-email" }))).rejects.toMatchObject({
      provider: "gmail",
      message: "Invalid recipient address",
    });
    expect(api.sendRaw).not.toHaveBeenCalled();
  });

  it("rejects invalid senders before using the API", async () => {
    const api = client();
    const provider = new GmailApiEmailProvider(api, "not-an-email");

    await expect(provider.send(message())).rejects.toBeInstanceOf(EmailDeliveryError);
    expect(api.sendRaw).not.toHaveBeenCalled();
  });

  it("fails closed when the access token cannot be renewed", async () => {
    const api = client();
    jest.mocked(api.ensureAccessToken).mockRejectedValue(new Error("invalid_grant"));
    const provider = new GmailApiEmailProvider(api, "no-reply@example.com");

    await expect(provider.send(message())).rejects.toMatchObject({
      message: "Gmail authentication failed",
    });
    expect(api.sendRaw).not.toHaveBeenCalled();
  });

  it("normalizes Gmail API and rate-limit errors", async () => {
    const api = client();
    jest.mocked(api.sendRaw).mockRejectedValue(new Error("429 rateLimitExceeded"));
    const provider = new GmailApiEmailProvider(api, "no-reply@example.com");

    await expect(provider.send(message())).rejects.toMatchObject({
      name: "EmailDeliveryError",
      provider: "gmail",
      message: "Gmail delivery failed",
    });
  });

  it("propagates Gmail API timeouts as a controlled delivery error", async () => {
    const api = client();
    jest
      .mocked(api.sendRaw)
      .mockRejectedValue(new Error("The operation was aborted due to timeout"));
    const provider = new GmailApiEmailProvider(api, "no-reply@example.com");

    await expect(provider.send(message())).rejects.toMatchObject({
      name: "EmailDeliveryError",
      provider: "gmail",
      message: "Gmail delivery failed",
    });
  });

  it("reports an unconfigured provider without calling the API", async () => {
    const provider = new GmailApiEmailProvider(null, "no-reply@example.com");

    expect(provider.configured).toBe(false);
    await expect(provider.send(message())).rejects.toMatchObject({
      message: "Email delivery is not configured",
    });
  });
});
