import { Worker } from "bullmq";

import type { WebhookDeliveryResultData } from "./webhook-delivery-job";
import { WebhookDeliveryResultConsumer } from "./webhook-delivery-result.consumer";

const mockClose = jest.fn().mockResolvedValue(undefined);

jest.mock("bullmq", () => ({
  Worker: jest.fn().mockImplementation((_name: string, handler: unknown) => ({
    handler,
    on: jest.fn(),
    close: mockClose,
  })),
}));

jest.mock("../database/prisma.service", () => ({ PrismaService: class {} }));

function setup() {
  const prisma = { webhookDelivery: { update: jest.fn().mockResolvedValue({ id: "delivery-1" }) } };
  const consumer = new WebhookDeliveryResultConsumer(
    prisma as never,
    {
      get: () => undefined,
    } as never,
  );
  return { consumer, prisma };
}

function registeredHandler(index = 0) {
  const worker = (Worker as unknown as jest.Mock).mock.results[index]?.value as {
    on: jest.Mock;
    handler: (job: { data: WebhookDeliveryResultData }) => Promise<void>;
  };
  return worker;
}

const delivered: WebhookDeliveryResultData = {
  attempt: 1,
  deliveryId: "delivery-1",
  error: null,
  final: true,
  responseCode: 200,
  status: "DELIVERED",
};

describe("WebhookDeliveryResultConsumer", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("registers a BullMQ worker with error logging and closes it", async () => {
    const { consumer } = setup();

    await consumer.onModuleInit();

    const worker = registeredHandler();
    expect((Worker as unknown as jest.Mock).mock.calls[0][2].concurrency).toBe(3);
    expect(worker.on).toHaveBeenCalledWith("failed", expect.any(Function));
    expect(worker.on).toHaveBeenCalledWith("error", expect.any(Function));

    await consumer.onModuleDestroy();
    expect(mockClose).toHaveBeenCalledTimes(1);
  });

  it("persists final delivery results", async () => {
    const { consumer, prisma } = setup();
    await consumer.onModuleInit();

    await registeredHandler().handler({ data: delivered });

    expect(prisma.webhookDelivery.update).toHaveBeenCalledWith({
      data: { error: null, responseCode: 200, status: "DELIVERED" },
      where: { id: "delivery-1" },
    });
  });

  it("ignores intermediate pending results and rethrows persistence errors", async () => {
    const { consumer, prisma } = setup();
    await consumer.onModuleInit();
    const worker = registeredHandler();

    await worker.handler({
      data: { ...delivered, error: "retrying", final: false, status: "PENDING" },
    });
    expect(prisma.webhookDelivery.update).not.toHaveBeenCalled();

    prisma.webhookDelivery.update.mockRejectedValueOnce(new Error("database down"));
    await expect(worker.handler({ data: delivered })).rejects.toThrow("database down");
  });
});
