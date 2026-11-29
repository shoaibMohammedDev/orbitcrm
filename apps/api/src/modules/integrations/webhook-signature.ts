import { createHmac, timingSafeEqual } from "node:crypto";

export const WEBHOOK_SIGNATURE_HEADER = "X-OrbitCRM-Signature";
export const WEBHOOK_TIMESTAMP_HEADER = "X-OrbitCRM-Timestamp";
export const WEBHOOK_SIGNATURE_VERSION = "v1";
export const WEBHOOK_REPLAY_TOLERANCE_SECONDS = 300;

export function webhookSigningInput(timestamp: string, rawBody: string): string {
  return `${timestamp}.${rawBody}`;
}

export function computeWebhookSignature(secret: string, timestamp: string, rawBody: string): string {
  return createHmac("sha256", secret)
    .update(webhookSigningInput(timestamp, rawBody))
    .digest("hex");
}

export function signWebhookPayload(secret: string, timestamp: string, rawBody: string): string {
  return `${WEBHOOK_SIGNATURE_VERSION}=${computeWebhookSignature(secret, timestamp, rawBody)}`;
}

export function webhookSignatureHeaders(
  secret: string,
  timestamp: string,
  rawBody: string,
): Record<string, string> {
  return {
    [WEBHOOK_SIGNATURE_HEADER]: signWebhookPayload(secret, timestamp, rawBody),
    [WEBHOOK_TIMESTAMP_HEADER]: timestamp,
  };
}

export interface VerifyWebhookSignatureInput {
  secret: string;
  timestamp: string;
  rawBody: string;
  signature: string | readonly string[] | null | undefined;
  now?: number;
  toleranceSeconds?: number;
}

export function verifyWebhookSignature(input: VerifyWebhookSignatureInput): boolean {
  const {
    secret,
    timestamp,
    rawBody,
    signature,
    now = Date.now(),
    toleranceSeconds = WEBHOOK_REPLAY_TOLERANCE_SECONDS,
  } = input;

  if (!/^\d{1,12}$/.test(timestamp)) return false;

  const timestampSeconds = Number(timestamp);
  if (!Number.isSafeInteger(timestampSeconds)) return false;
  if (!Number.isFinite(toleranceSeconds) || toleranceSeconds < 0) return false;
  if (Math.abs(now / 1000 - timestampSeconds) > toleranceSeconds) return false;

  const expected = Buffer.from(computeWebhookSignature(secret, timestamp, rawBody), "hex");
  const candidates = typeof signature === "string" ? [signature] : (signature ?? []);

  return candidates.some((candidate) => {
    const match = /^v1=([0-9a-f]{64})$/i.exec(candidate);
    if (!match) return false;
    const actual = Buffer.from(match[1] as string, "hex");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  });
}
