import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { EmailService } from "./email.service";
import { emailTemplate } from "./templates";

@Injectable()
export class AuthEmailService {
  constructor(
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(EmailService) private readonly email: EmailService,
  ) {}

  get configured(): boolean {
    return this.email.configured;
  }

  async sendPasswordReset(to: string, token: string): Promise<void> {
    const link = this.link("/reset-password", token);
    const paragraphs = [
      "We received a request to reset your OrbitCRM password.",
      "The link expires in 30 minutes and can be used once.",
      "If you did not request a reset, you can ignore this email.",
    ];

    await this.email.sendRequired(
      to,
      "Reset your OrbitCRM password",
      [...paragraphs, "", `Open this link: ${link}`].join("\n"),
      emailTemplate("Reset your password", paragraphs, link),
    );
  }

  async sendEmailVerification(to: string, token: string): Promise<void> {
    const link = this.link("/api/v1/auth/verify-email", token);
    const paragraphs = [
      "Verify your email address to finish setting up your OrbitCRM account.",
      "The link expires in 24 hours and can be used once.",
      "If you did not create this account, you can ignore this email.",
    ];

    await this.email.sendRequired(
      to,
      "Verify your OrbitCRM email address",
      [...paragraphs, "", `Open this link: ${link}`].join("\n"),
      emailTemplate("Verify your email", paragraphs, link),
    );
  }

  private link(path: string, token: string): string {
    const origin = this.config.getOrThrow<string>("WEB_ORIGIN").replace(/\/+$/, "");

    return `${origin}${path}?token=${encodeURIComponent(token)}`;
  }
}
