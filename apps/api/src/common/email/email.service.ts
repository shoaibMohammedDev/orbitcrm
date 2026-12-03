import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { createEmailProvider } from "./email-provider.factory";
import type { EmailProvider } from "./email-provider.interface";

/*
 * All application email goes through this facade. The active provider is selected by
 * EMAIL_PROVIDER; callers keep their existing signatures and never see provider-specific code.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly provider: EmailProvider;

  constructor(@Inject(ConfigService) config: ConfigService) {
    this.provider = createEmailProvider(config);
  }

  get configured(): boolean {
    return this.provider.configured;
  }

  async send(to: string, subject: string, text: string, html?: string): Promise<void> {
    if (!this.provider.configured) {
      this.logger.warn("Email delivery is not configured; email skipped");
      return;
    }

    await this.provider.send({
      from: "",
      ...(html ? { html } : {}),
      subject,
      text,
      to,
    });
  }

  async sendRequired(to: string, subject: string, text: string, html?: string): Promise<void> {
    if (!this.provider.configured) {
      throw new Error("Email delivery is not configured");
    }

    try {
      await this.provider.send({
        from: "",
        ...(html ? { html } : {}),
        subject,
        text,
        to,
      });
    } catch (error) {
      this.logSendFailure("required", error);
      throw error;
    }
  }

  private logSendFailure(action: string, error: unknown): void {
    const details = error instanceof Error ? error.message : String(error ?? "");
    const response = details
      .replace(/\s+/g, " ")
      .replace(/re_[A-Za-z0-9_-]+/g, "[redacted]")
      .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "[email]")
      .slice(0, 200);

    this.logger.error(`Email ${action} failed provider=${this.provider.name} response=${response}`);
  }
}
