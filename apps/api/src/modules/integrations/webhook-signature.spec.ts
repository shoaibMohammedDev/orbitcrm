import {
  WEBHOOK_REPLAY_TOLERANCE_SECONDS,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_TIMESTAMP_HEADER,
  computeWebhookSignature,
  signWebhookPayload,
  verifyWebhookSignature,
  webhookSignatureHeaders,
  webhookSigningInput,
} from "./webhook-signature";

const SECRET = "integration-signing-secret";
const BODY = JSON.stringify({ event: "lead.created", integrationId: "integration-1" });
const NOW = 1_700_000_000_000;

describe("webhook signatures", () => {
  it("builds the signed input from timestamp and raw body", () => {
    expect(webhookSigningInput("1700000000", BODY)).toBe(`1700000000.${BODY}`);
  });

  it("signs with the v1 prefix and emits both headers", () => {
    const timestamp = "1700000000";
    const headers = webhookSignatureHeaders(SECRET, timestamp, BODY);

    expect(headers[WEBHOOK_TIMESTAMP_HEADER]).toBe(timestamp);
    expect(headers[WEBHOOK_SIGNATURE_HEADER]).toBe(
      `v1=${computeWebhookSignature(SECRET, timestamp, BODY)}`,
    );
    expect(headers[WEBHOOK_SIGNATURE_HEADER]).toMatch(/^v1=[0-9a-f]{64}$/);
  });

  it("verifies a valid signature at the boundary of the replay window", () => {
    const timestamp = String(Math.floor(NOW / 1000));
    const signature = signWebhookPayload(SECRET, timestamp, BODY);

    expect(
      verifyWebhookSignature({
        now: NOW,
        rawBody: BODY,
        secret: SECRET,
        signature,
        timestamp,
        toleranceSeconds: WEBHOOK_REPLAY_TOLERANCE_SECONDS,
      }),
    ).toBe(true);
  });

  it("rejects a body that does not match the signature", () => {
    const timestamp = String(Math.floor(NOW / 1000));

    expect(
      verifyWebhookSignature({
        now: NOW,
        rawBody: `${BODY} `,
        secret: SECRET,
        signature: signWebhookPayload(SECRET, timestamp, BODY),
        timestamp,
      }),
    ).toBe(false);
  });

  it("rejects stale and future timestamps even with a valid signature", () => {
    const staleTimestamp = String(Math.floor(NOW / 1000) - WEBHOOK_REPLAY_TOLERANCE_SECONDS - 1);
    const futureTimestamp = String(Math.floor(NOW / 1000) + WEBHOOK_REPLAY_TOLERANCE_SECONDS + 1);

    expect(
      verifyWebhookSignature({
        now: NOW,
        rawBody: BODY,
        secret: SECRET,
        signature: signWebhookPayload(SECRET, staleTimestamp, BODY),
        timestamp: staleTimestamp,
      }),
    ).toBe(false);
    expect(
      verifyWebhookSignature({
        now: NOW,
        rawBody: BODY,
        secret: SECRET,
        signature: signWebhookPayload(SECRET, futureTimestamp, BODY),
        timestamp: futureTimestamp,
      }),
    ).toBe(false);
  });

  it("rejects malformed timestamps, signatures, and wrong secrets", () => {
    const timestamp = String(Math.floor(NOW / 1000));
    const signature = signWebhookPayload(SECRET, timestamp, BODY);

    expect(
      verifyWebhookSignature({
        now: NOW,
        rawBody: BODY,
        secret: SECRET,
        signature,
        timestamp: "not-a-timestamp",
      }),
    ).toBe(false);
    expect(
      verifyWebhookSignature({
        now: NOW,
        rawBody: BODY,
        secret: SECRET,
        signature: "v1=deadbeef",
        timestamp,
      }),
    ).toBe(false);
    expect(
      verifyWebhookSignature({
        now: NOW,
        rawBody: BODY,
        secret: "wrong-secret",
        signature,
        timestamp,
      }),
    ).toBe(false);
    expect(
      verifyWebhookSignature({
        now: NOW,
        rawBody: BODY,
        secret: SECRET,
        signature: null,
        timestamp,
      }),
    ).toBe(false);
  });

  it("accepts one valid signature among several candidates", () => {
    const timestamp = String(Math.floor(NOW / 1000));

    expect(
      verifyWebhookSignature({
        now: NOW,
        rawBody: BODY,
        secret: SECRET,
        signature: ["v1=deadbeef", signWebhookPayload(SECRET, timestamp, BODY)],
        timestamp,
      }),
    ).toBe(true);
  });
});
