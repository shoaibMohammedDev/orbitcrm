import { Queue } from "bullmq";

import {
  WEBHOOK_DELIVERY_BACKOFF_DELAY_MS,
  WEBHOOK_DELIVERY_MAX_ATTEMPTS,
  type WebhookDeliveryJobData,
} from "./webhook-delivery-job";
import { WebhookDeliveryQueue } from "./webhook-delivery.queue";

const mockAdd = jest.fn().mockResolvedValue({ id: "job-1" });
const mockClose = jest.fn().mockResolvedValue(undefined);
const mockDisconnect = jest.fn().mockResolvedValue(undefined);

jest.mock("bullmq", () => ({
  Queue: jest.fn().mockImplementation(() => ({
    add: mockAdd,
    close: mockClose,
    disconnect: mockDisconnect,
  })),
}));

const job: WebhookDeliveryJobData = {
  attempt: 1,
  body: "{}",
  deliveryId: "delivery-1",
  event: "test.event",
  headers: {},
  integrationId: "integration-1",
  url: "https://example.com/hook",
};

describe("WebhookDeliveryQueue", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("enqueues deliveries with retry and backoff options", async () => {
    const queue = new WebhookDeliveryQueue({
      get: (key: string) =>
        key === "REDIS_URL" ? "redis://:secret@redis.example.com:6380/1" : undefined,
    } as never);

    expect(Queue).toHaveBeenCalledWith(
      "webhook-deliveries",
      expect.objectContaining({
        connection: expect.objectContaining({ host: "redis.example.com", port: 6380 }),
      }),
    );

    await expect(queue.enqueue(job)).resolves.toBe("job-1");
    expect(mockAdd).toHaveBeenCalledWith(
      "deliver",
      job,
      expect.objectContaining({
        attempts: WEBHOOK_DELIVERY_MAX_ATTEMPTS,
        backoff: { delay: WEBHOOK_DELIVERY_BACKOFF_DELAY_MS, type: "exponential" },
        jobId: "webhook-delivery:delivery-1",
      }),
    );
  });

  it("closes the queue on module destroy", async () => {
    const queue = new WebhookDeliveryQueue({ get: () => undefined } as never);

    await queue.onModuleDestroy();

    expect(mockClose).toHaveBeenCalledTimes(1);
    expect(mockDisconnect).toHaveBeenCalledTimes(1);
  });
});
