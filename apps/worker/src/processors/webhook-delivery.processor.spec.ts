import type { JobEnvelope } from "../jobs/job-envelope";
import type { WebhookDeliveryJobData } from "../jobs/webhook-delivery-job";
import type { DeliveryIdempotencyService } from "../infrastructure/delivery-idempotency.service";
import type { WebhookDeliveryResultQueue } from "../queues/webhook-delivery-result.queue";
import { assertResolvablePublicUrl } from "../security/public-url";
import { WebhookDeliveryProcessor } from "./webhook-delivery.processor";

jest.mock("../security/public-url", () => ({
  assertResolvablePublicUrl: jest.fn().mockResolvedValue(undefined),
}));

describe("WebhookDeliveryProcessor", () => {
  const originalFetch = global.fetch;
  let processor: WebhookDeliveryProcessor;
  let idempotency: {
    claim: jest.Mock;
    outcome: jest.Mock;
    takeover: jest.Mock;
    saveOutcome: jest.Mock;
  };
  let results: { publish: jest.Mock };
  let fetchMock: jest.Mock;

  const envelope = (attempt = 1): JobEnvelope<WebhookDeliveryJobData> => ({
    id: "job-1",
    type: "deliver",
    createdAt: new Date().toISOString(),
    payload: {
      attempt,
      body: '{"event":"test.event"}',
      deliveryId: "delivery-1",
      event: "test.event",
      headers: {
        "Content-Type": "application/json",
        "X-OrbitCRM-Signature": "v1=abc",
        "X-OrbitCRM-Timestamp": "123",
      },
      integrationId: "integration-1",
      url: "https://example.com/hook",
    },
  });

  beforeEach(() => {
    idempotency = {
      claim: jest.fn().mockResolvedValue(true),
      outcome: jest.fn().mockResolvedValue(null),
      takeover: jest.fn().mockResolvedValue(undefined),
      saveOutcome: jest.fn().mockResolvedValue(undefined),
    };
    results = { publish: jest.fn().mockResolvedValue(undefined) };
    fetchMock = jest.fn().mockResolvedValue({ ok: true, status: 200 });
    global.fetch = fetchMock as unknown as typeof fetch;
    processor = new WebhookDeliveryProcessor(
      results as unknown as WebhookDeliveryResultQueue,
      idempotency as unknown as DeliveryIdempotencyService,
    );
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.clearAllMocks();
  });

  it("delivers with the original signed headers and records the outcome", async () => {
    await processor.process(envelope());

    expect(assertResolvablePublicUrl).toHaveBeenCalledWith("https://example.com/hook");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://example.com/hook",
      expect.objectContaining({
        body: '{"event":"test.event"}',
        headers: expect.objectContaining({ "X-OrbitCRM-Signature": "v1=abc" }),
        method: "POST",
        redirect: "error",
      }),
    );
    expect(idempotency.saveOutcome).toHaveBeenCalledWith(
      expect.objectContaining({ deliveryId: "delivery-1", final: true, status: "DELIVERED" }),
    );
    expect(results.publish).toHaveBeenCalledWith(
      expect.objectContaining({ status: "DELIVERED", responseCode: 200 }),
    );
  });

  it("throws on a non-final failure so BullMQ retries", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500 });

    await expect(processor.process(envelope(1))).rejects.toThrow("Webhook responded with 500");
    expect(results.publish).toHaveBeenCalledWith(
      expect.objectContaining({ final: false, status: "PENDING" }),
    );
  });

  it("does not throw on the final failed attempt", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500 });

    await expect(processor.process(envelope(3))).resolves.toBeUndefined();
    expect(results.publish).toHaveBeenCalledWith(
      expect.objectContaining({ final: true, status: "FAILED" }),
    );
  });

  it("republishes a recorded outcome instead of POSTing twice", async () => {
    const previous = {
      attempt: 1,
      deliveryId: "delivery-1",
      error: null,
      final: true,
      responseCode: 200,
      status: "DELIVERED" as const,
    };
    idempotency.claim.mockResolvedValue(false);
    idempotency.outcome.mockResolvedValue(previous);

    await processor.process(envelope(1));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(results.publish).toHaveBeenCalledWith(previous);
    expect(idempotency.takeover).not.toHaveBeenCalled();
  });

  it("takes over a claim when no outcome was recorded", async () => {
    idempotency.claim.mockResolvedValue(false);

    await processor.process(envelope(1));

    expect(idempotency.takeover).toHaveBeenCalledWith("delivery-1", 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
