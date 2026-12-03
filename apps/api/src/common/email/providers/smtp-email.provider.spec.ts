import type { ConfigService } from "@nestjs/config";
import nodemailer from "nodemailer";

import { SmtpEmailProvider } from "./smtp-email.provider";

jest.mock("nodemailer", () => ({
  __esModule: true,
  default: { createTransport: jest.fn() },
}));

const sendMail = jest.fn();

function config(values: Record<string, string | number>): ConfigService {
  return {
    get: jest.fn((key: string) => values[key]),
  } as unknown as ConfigService;
}

describe("SmtpEmailProvider", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    sendMail.mockReset().mockResolvedValue({});
    jest.mocked(nodemailer.createTransport).mockReturnValue({ sendMail } as never);
  });

  it("delivers using the configured SMTP transport", async () => {
    const provider = new SmtpEmailProvider(
      config({ SMTP_FROM: "OrbitCRM <no-reply@example.com>", SMTP_HOST: "smtp.example.com" }),
    );

    await expect(
      provider.send({
        from: "",
        html: "<p>Verify</p>",
        subject: "Verify your OrbitCRM email address",
        text: "Verify your email",
        to: "person@example.com",
      }),
    ).resolves.toEqual({ accepted: true });
    expect(sendMail).toHaveBeenCalledWith({
      from: "OrbitCRM <no-reply@example.com>",
      html: "<p>Verify</p>",
      subject: "Verify your OrbitCRM email address",
      text: "Verify your email",
      to: "person@example.com",
    });
  });

  it("rejects invalid recipients", async () => {
    const provider = new SmtpEmailProvider(config({ SMTP_HOST: "smtp.example.com" }));

    await expect(
      provider.send({ from: "", subject: "Subject", text: "Body", to: "bad-address" }),
    ).rejects.toMatchObject({ message: "Invalid recipient address" });
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("normalizes transport failures without exposing SMTP internals", async () => {
    sendMail.mockRejectedValue(new Error("535 auth failure secret"));
    const provider = new SmtpEmailProvider(config({ SMTP_HOST: "smtp.example.com" }));

    await expect(
      provider.send({ from: "", subject: "Subject", text: "Body", to: "person@example.com" }),
    ).rejects.toMatchObject({ provider: "smtp", message: "SMTP delivery failed" });
  });

  it("reports an unconfigured provider", async () => {
    const provider = new SmtpEmailProvider(config({}));

    expect(provider.configured).toBe(false);
    await expect(
      provider.send({ from: "", subject: "Subject", text: "Body", to: "person@example.com" }),
    ).rejects.toMatchObject({ message: "Email delivery is not configured" });
  });
});
