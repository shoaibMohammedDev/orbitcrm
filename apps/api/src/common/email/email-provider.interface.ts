export interface EmailMessage {
  from: string;
  html?: string;
  subject: string;
  text: string;
  to: string;
}

export interface EmailResult {
  accepted: boolean;
  providerMessageId?: string;
}

export interface EmailProvider {
  readonly configured: boolean;
  readonly name: string;
  send(message: EmailMessage): Promise<EmailResult>;
}

export class EmailDeliveryError extends Error {
  readonly provider: string;

  constructor(provider: string, message: string) {
    super(message);
    this.name = "EmailDeliveryError";
    this.provider = provider;
  }
}

export function invalidRecipient(address: string): boolean {
  return !/^[^\s@<>]+@[^\s@<>.]+(?:\.[^\s@<>.]+)+$/.test(address) || address.length > 320;
}
