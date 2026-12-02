import {
  WEBHOOK_DELIVERY_BACKOFF_DELAY_MS,
  WEBHOOK_DELIVERY_JOB_NAME,
  WEBHOOK_DELIVERY_MAX_ATTEMPTS,
  WEBHOOK_DELIVERY_QUEUE,
  WEBHOOK_DELIVERY_RESULT_QUEUE,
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
  });

  it("derives a stable job id from the delivery id", () => {
    expect(webhookDeliveryJobId("delivery-1")).toBe("webhook-delivery:delivery-1");
    expect(webhookDeliveryJobId("delivery-1")).toBe(webhookDeliveryJobId("delivery-1"));
  });
});
