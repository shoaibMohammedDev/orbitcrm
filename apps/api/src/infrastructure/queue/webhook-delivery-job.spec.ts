import {
  WEBHOOK_DELIVERY_BACKOFF_DELAY_MS,
  WEBHOOK_DELIVERY_JOB_NAME,
  WEBHOOK_DELIVERY_MAX_ATTEMPTS,
  WEBHOOK_DELIVERY_QUEUE,
  WEBHOOK_DELIVERY_RESULT_QUEUE,
  WEBHOOK_DELIVERY_TIMEOUT_MS,
  webhookBackoffDelay,
  webhookDeliveryJobId,
  webhookDeliveryJobOptions,
} from "./webhook-delivery-job";

describe("webhook delivery retry policy", () => {
  it("uses a dedicated queue name for deliveries and results", () => {
    expect(WEBHOOK_DELIVERY_QUEUE).toBe("webhook-deliveries");
    expect(WEBHOOK_DELIVERY_RESULT_QUEUE).toBe("webhook-delivery-results");
    expect(WEBHOOK_DELIVERY_JOB_NAME).toBe("deliver");
  });

  it("allows three attempts with exponential backoff", () => {
    expect(webhookDeliveryJobOptions.attempts).toBe(3);
    expect(WEBHOOK_DELIVERY_MAX_ATTEMPTS).toBe(3);
    expect(webhookDeliveryJobOptions.backoff.type).toBe("exponential");
    expect(webhookDeliveryJobOptions.backoff.delay).toBe(WEBHOOK_DELIVERY_BACKOFF_DELAY_MS);
    expect([1, 2, 3].map(webhookBackoffDelay)).toEqual([1000, 2000, 4000]);
    expect(webhookBackoffDelay(0)).toBe(WEBHOOK_DELIVERY_BACKOFF_DELAY_MS);
  });

  it("bounds each HTTP attempt to five seconds", () => {
    expect(WEBHOOK_DELIVERY_TIMEOUT_MS).toBe(5000);
  });

  it("derives a stable job id from the delivery id", () => {
    expect(webhookDeliveryJobId("delivery-1")).toBe("webhook-delivery:delivery-1");
    expect(webhookDeliveryJobId("delivery-1")).toBe(webhookDeliveryJobId("delivery-1"));
  });
});
