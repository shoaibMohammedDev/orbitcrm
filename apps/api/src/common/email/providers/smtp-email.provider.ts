import type { ConfigService } from "@nestjs/config";
import nodemailer, { type Transporter } from "nodemailer";

import {
  EmailDeliveryError,
  invalidRecipient,
  type EmailMessage,
  type EmailProvider,
  type EmailResult,
} from "../email-provider.interface";

const SMTP_CONNECTION_TIMEOUT_MS = 5_000;
const SMTP_GREETING_TIMEOUT_MS = 5_000;
const SMTP_SOCKET_TIMEOUT_MS = 10_000;

export class SmtpEmailProvider implements EmailProvider {
  readonly name = "smtp";
  private readonly transporter: Transporter | null;
  private readonly defaultFrom: string;

  constructor(config: ConfigService) {
    const host = config.get<string>("SMTP_HOST");
    this.defaultFrom = config.get<string>("SMTP_FROM") ?? "OrbitCRM <no-reply@orbitcrm.local>";

    this.transporter = host
      ? nodemailer.createTransport({
          auth: config.get<string>("SMTP_USER")
            ? {
                pass: config.get<string>("SMTP_PASS"),
                user: config.get<string>("SMTP_USER"),
              }
            : undefined,
          connectionTimeout: SMTP_CONNECTION_TIMEOUT_MS,
          greetingTimeout: SMTP_GREETING_TIMEOUT_MS,
          host,
          port: config.get<number>("SMTP_PORT") ?? 587,
          secure: config.get<number>("SMTP_PORT") === 465,
          socketTimeout: SMTP_SOCKET_TIMEOUT_MS,
        })
      : null;
  }

  get configured(): boolean {
    return this.transporter !== null;
  }

  async send(message: EmailMessage): Promise<EmailResult> {
    if (!this.transporter) {
      throw new EmailDeliveryError(this.name, "Email delivery is not configured");
    }

    const to = message.to.trim();
    if (invalidRecipient(to)) {
      throw new EmailDeliveryError(this.name, "Invalid recipient address");
    }

    try {
      await this.transporter.sendMail({
        from: message.from || this.defaultFrom,
        ...(message.html ? { html: message.html } : {}),
        subject: message.subject,
        text: message.text,
        to,
      });
      return { accepted: true };
    } catch {
      throw new EmailDeliveryError(this.name, "SMTP delivery failed");
    }
  }
}
