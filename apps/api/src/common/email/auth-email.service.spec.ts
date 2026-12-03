import { AuthEmailService } from "./auth-email.service";
import type { EmailService } from "./email.service";

function createAuthEmailService(origin: string) {
  const config = {
    getOrThrow: jest.fn((key: string) => {
      if (key === "WEB_ORIGIN") {
        return origin;
      }
      throw new Error(`Missing ${key}`);
    }),
  };
  const email = {
    configured: true,
    sendRequired: jest.fn(),
  };

  const service = new AuthEmailService(config as never, email as unknown as EmailService);

  return { config, email, service };
}

describe("AuthEmailService", () => {
  it("builds the verification link from the web origin", async () => {
    const { email, service } = createAuthEmailService("https://app.example.com/");

    await service.sendEmailVerification("person@example.com", "raw-token-value");

    expect(email.sendRequired).toHaveBeenCalledWith(
      "person@example.com",
      "Verify your OrbitCRM email address",
      expect.stringContaining("https://app.example.com/verify-email?token=raw-token-value"),
      expect.any(String),
    );
  });

  it("builds the password reset link from the web origin", async () => {
    const { email, service } = createAuthEmailService("https://app.example.com");

    await service.sendPasswordReset("person@example.com", "raw-token-value");

    expect(email.sendRequired).toHaveBeenCalledWith(
      "person@example.com",
      "Reset your OrbitCRM password",
      expect.stringContaining("https://app.example.com/reset-password?token=raw-token-value"),
      expect.any(String),
    );
  });
});
