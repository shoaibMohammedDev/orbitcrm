import { randomBytes } from "node:crypto";

import { Logger } from "@nestjs/common";

import {
  EmailDeliveryError,
  invalidRecipient,
  type EmailMessage,
  type EmailProvider,
  type EmailResult,
} from "../email-provider.interface";
import type { GmailApiClient } from "./gmail-api.client";

const HEADER_LIMIT = 512;

function sanitizeHeader(value: string): string {
  return value
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, HEADER_LIMIT);
}

function encodeSubject(value: string): string {
  return `=?UTF-8?B?${Buffer.from(sanitizeHeader(value), "utf8").toString("base64")}?=`;
}

function base64Part(contentType: string, content: string, boundary?: string): string[] {
  const lines = [
    ...(boundary ? [`--${boundary}`] : []),
    `Content-Type: ${contentType}; charset=UTF-8`,
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(content, "utf8").toString("base64"),
    "",
  ];

  return lines;
}

export function buildRawMessage(message: EmailMessage, from: string): string {
  const hasHtml = Boolean(message.html);
  const boundary = `orbitcrm_${randomBytes(16).toString("hex")}`;
  const lines = [
    `From: ${sanitizeHeader(from)}`,
    `To: ${sanitizeHeader(message.to)}`,
    `Subject: ${encodeSubject(message.subject)}`,
    "MIME-Version: 1.0",
    hasHtml
      ? `Content-Type: multipart/alternative; boundary="${boundary}"`
      : "Content-Type: text/plain; charset=UTF-8",
    "",
    ...base64Part("text/plain", message.text, hasHtml ? boundary : undefined),
  ];

  if (message.html) {
    lines.push(...base64Part("text/html", message.html, boundary));
    lines.push(`--${boundary}--`, "");
  }

  return Buffer.from(lines.join("\r\n"), "utf8").toString("base64url");
}

function failureReason(error: unknown): string {
  if (!(error instanceof Error)) {
    return "unknown error";
  }

  return error.message.replace(/[^A-Za-z0-9 _:.,-]/g, "").slice(0, 200) || error.name;
}

export class GmailApiEmailProvider implements EmailProvider {
  readonly name = "gmail";
  private readonly logger = new Logger(GmailApiEmailProvider.name);

  constructor(
    private readonly client: GmailApiClient | null,
    private readonly sender: string,
  ) {}

  get configured(): boolean {
    return this.client !== null;
  }

  async send(message: EmailMessage): Promise<EmailResult> {
    if (!this.client) {
      throw new EmailDeliveryError(this.name, "Email delivery is not configured");
    }

    const to = message.to.trim();

    if (invalidRecipient(to)) {
      throw new EmailDeliveryError(this.name, "Invalid recipient address");
    }

    const from = message.from || this.sender;

    if (invalidRecipient(from.replace(/^[^<]*<([^>]+)>.*$/, "$1"))) {
      throw new EmailDeliveryError(this.name, "Invalid sender address");
    }

    try {
      await this.client.ensureAccessToken();
    } catch (error) {
      if (error instanceof EmailDeliveryError) {
        throw error;
      }
      this.logger.warn(`Gmail token renewal failed: ${failureReason(error)}`);
      throw new EmailDeliveryError(this.name, "Gmail authentication failed");
    }

    const raw = buildRawMessage({ ...message, to }, from);

    try {
      const providerMessageId = await this.client.sendRaw(raw);
      return {
        accepted: true,
        ...(providerMessageId ? { providerMessageId } : {}),
      };
    } catch (error) {
      this.logger.warn(`Gmail delivery failed: ${failureReason(error)}`);
      throw new EmailDeliveryError(this.name, "Gmail delivery failed");
    }
  }
}
