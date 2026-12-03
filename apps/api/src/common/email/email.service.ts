import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import nodemailer, { type Transporter } from "nodemailer";

/*
 * SMTP is optional in the deployment model: when SMTP_HOST is absent the transporter is null
 * and the service still starts. Callers choose the failure semantics. `send` is best-effort and
 * logs a warning when delivery is skipped; `sendRequired` throws so a required message cannot be
 * silently lost. Authentication is configured only when SMTP_USER is present.
 *
 * The timeouts are deliberately short: an unreachable or hanging SMTP server must fail the send
 * in seconds, not hold the request open until the platform's own 120s router timeout.
 */
const SMTP_CONNECTION_TIMEOUT_MS = 5_000;
const SMTP_GREETING_TIMEOUT_MS = 5_000;
const SMTP_SOCKET_TIMEOUT_MS = 10_000;
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;

  constructor(@Inject(ConfigService) config: ConfigService) {
    const host = config.get<string>("SMTP_HOST");
    this.from = config.get<string>("SMTP_FROM") ?? "OrbitCRM <no-reply@orbitcrm.local>";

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

  async send(to: string, subject: string, text: string, html?: string): Promise<void> {
    if (!this.transporter) {
      this.logger.warn("SMTP is not configured; email skipped");
      return;
    }

    await this.transporter.sendMail({
      from: this.from,
      ...(html ? { html } : {}),
      subject,
      text,
      to,
    });
  }

  async sendRequired(to: string, subject: string, text: string, html?: string): Promise<void> {
    if (!this.transporter) {
      throw new Error("SMTP is not configured");
    }

    try {
      await this.transporter.sendMail({
        from: this.from,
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
    const details = (error ?? {}) as {
      code?: unknown;
      command?: unknown;
      response?: unknown;
      responseCode?: unknown;
    };
    const response = String(details.response ?? "")
      .replace(/\s+/g, " ")
      .replace(/re_[A-Za-z0-9_-]+/g, "[redacted]")
      .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "[email]")
      .slice(0, 200);

    this.logger.error(
      `Email ${action} failed code=${String(details.code ?? "")} command=${String(details.command ?? "")} responseCode=${String(details.responseCode ?? "")} response=${response}`,
    );
  }
}
