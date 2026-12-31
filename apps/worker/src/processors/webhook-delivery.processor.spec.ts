import { EventEmitter } from "node:events";
import * as https from "node:https";
import { checkServerIdentity } from "node:tls";
import type * as Https from "node:https";
import type * as Tls from "node:tls";
import type { JobEnvelope } from "../jobs/job-envelope";
import type { WebhookDeliveryJobData } from "../jobs/webhook-delivery-job";
import type { DeliveryIdempotencyService } from "../infrastructure/delivery-idempotency.service";
import type { WebhookDeliveryResultQueue } from "../queues/webhook-delivery-result.queue";
import { resolvePublicUrl } from "../security/public-url";
import { WebhookDeliveryProcessor } from "./webhook-delivery.processor";

jest.mock("node:https", () => {
  const actual = jest.requireActual<typeof Https>("node:https");
  return { ...actual, request: jest.fn() };
});

jest.mock("node:tls", () => {
  const actual = jest.requireActual<typeof Tls>("node:tls");
  return { ...actual, checkServerIdentity: jest.fn().mockReturnValue(undefined) };
});

jest.mock("../security/public-url", () => ({
  resolvePublicUrl: jest.fn().mockResolvedValue({
    address: "93.184.216.34",
    family: 4,
    hostname: "example.com",
    url: new URL("https://example.com/hook"),
  }),
}));

describe("WebhookDeliveryProcessor", () => {
  let processor: WebhookDeliveryProcessor;
  let idempotency: {
    claim: jest.Mock;
    outcome: jest.Mock;
    takeover: jest.Mock;
    saveOutcome: jest.Mock;
  };
  let results: { publish: jest.Mock };
  let requestMock: jest.Mock;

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

  const response = (
    statusCode: number,
  ): EventEmitter & { statusCode: number; resume: jest.Mock } => {
    const incoming = new EventEmitter() as EventEmitter & { statusCode: number; resume: jest.Mock };
    incoming.statusCode = statusCode;
    incoming.resume = jest.fn(() => process.nextTick(() => incoming.emit("end")));
    return incoming;
  };

  const installResponse = (statusCode: number): void => {
    requestMock.mockImplementation((_url, _options, callback) => {
      callback(response(statusCode));
      const request = new EventEmitter() as EventEmitter & { end: jest.Mock; destroy: jest.Mock };
      request.end = jest.fn();
      request.destroy = jest.fn();
      return request;
    });
  };

  beforeEach(() => {
    idempotency = {
      claim: jest.fn().mockResolvedValue(true),
      outcome: jest.fn().mockResolvedValue(null),
      takeover: jest.fn().mockResolvedValue(undefined),
      saveOutcome: jest.fn().mockResolvedValue(undefined),
    };
    results = { publish: jest.fn().mockResolvedValue(undefined) };
    requestMock = jest.mocked(https.request) as unknown as jest.Mock;
    requestMock.mockReset();
    requestMock.mockImplementation((...args: unknown[]) => {
      const [, , callback] = args as [URL, https.RequestOptions, (response: EventEmitter) => void];
      const request = new EventEmitter() as EventEmitter & { end: jest.Mock; destroy: jest.Mock };
      request.end = jest.fn();
      request.destroy = jest.fn();
      callback(response(200));
      return request as unknown as ReturnType<typeof https.request>;
    });
    processor = new WebhookDeliveryProcessor(
      results as unknown as WebhookDeliveryResultQueue,
      idempotency as unknown as DeliveryIdempotencyService,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("pins the socket to the validated IP while retaining TLS hostname verification", async () => {
    await processor.process(envelope());

    expect(resolvePublicUrl).toHaveBeenCalledWith("https://example.com/hook");
    expect(requestMock).toHaveBeenCalledWith(
      new URL("https://example.com/hook"),
      expect.objectContaining({
        family: 4,
        hostname: "93.184.216.34",
        servername: "example.com",
        checkServerIdentity: expect.any(Function),
        method: "POST",
        timeout: 5000,
        headers: expect.objectContaining({ "X-OrbitCRM-Signature": "v1=abc" }),
      }),
      expect.any(Function),
    );
    const options = requestMock.mock.calls[0]?.[1] as https.RequestOptions;
    expect(options.checkServerIdentity?.("example.com", {} as never)).toBeUndefined();
    expect(jest.mocked(checkServerIdentity)).toHaveBeenCalledWith("example.com", {});
    expect(idempotency.saveOutcome).toHaveBeenCalledWith(
      expect.objectContaining({ deliveryId: "delivery-1", final: true, status: "DELIVERED" }),
    );
  });

  it("treats redirects as failed responses without following them", async () => {
    installResponse(302);

    await expect(processor.process(envelope(1))).rejects.toThrow("Webhook responded with 302");
    expect(requestMock).toHaveBeenCalledTimes(1);
    expect(results.publish).toHaveBeenCalledWith(expect.objectContaining({ status: "PENDING" }));
  });

  it("throws on a non-final failure so BullMQ retries", async () => {
    installResponse(500);

    await expect(processor.process(envelope(1))).rejects.toThrow("Webhook responded with 500");
    expect(results.publish).toHaveBeenCalledWith(
      expect.objectContaining({ final: false, status: "PENDING" }),
    );
  });

  it("does not throw on the final failed attempt", async () => {
    installResponse(500);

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

    expect(requestMock).not.toHaveBeenCalled();
    expect(results.publish).toHaveBeenCalledWith(previous);
    expect(idempotency.takeover).not.toHaveBeenCalled();
  });

  it("takes over a claim when no outcome was recorded", async () => {
    idempotency.claim.mockResolvedValue(false);

    await processor.process(envelope(1));

    expect(idempotency.takeover).toHaveBeenCalledWith("delivery-1", 1);
    expect(requestMock).toHaveBeenCalledTimes(1);
  });
});
