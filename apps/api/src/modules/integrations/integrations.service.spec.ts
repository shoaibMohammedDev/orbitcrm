import { IntegrationsService } from "./integrations.service";
import { WEBHOOK_SIGNATURE_HEADER, WEBHOOK_TIMESTAMP_HEADER } from "./webhook-signature";
import { computeWebhookSignature } from "./webhook-signature";

const WEBHOOK_URL = "https://hooks.example.com/orbitcrm";

function setup(webhookUrl = WEBHOOK_URL) {
  const prisma = {
    integration: {
      create: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue({
        id: "integration-1",
        tokenCipher: "encrypted-token",
        webhookUrl,
      }),
    },
    webhookDelivery: {
      create: jest.fn().mockResolvedValue({
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        error: null,
        event: "lead.created",
        id: "delivery-1",
        responseCode: null,
        status: "PENDING",
      }),
      findMany: jest.fn().mockResolvedValue([]),
      update: jest.fn(),
    },
  };
  const cipher = {
    decrypt: jest.fn().mockReturnValue("signing-secret"),
    encrypt: jest.fn().mockReturnValue("encrypted-token"),
  };
  const deliveryQueue = { enqueue: jest.fn().mockResolvedValue("job-1") };
  const service = new IntegrationsService(prisma as never, cipher as never, deliveryQueue as never);

  return { cipher, deliveryQueue, prisma, service };
}

describe("IntegrationsService webhook test delivery", () => {
  it("enqueues a signed delivery instead of calling the endpoint inline", async () => {
    const { cipher, deliveryQueue, prisma, service } = setup();

    const result = await service.test("workspace-1", "integration-1", "lead.created");

    expect(result.status).toBe("PENDING");
    expect(cipher.decrypt).toHaveBeenCalledWith("encrypted-token");
    expect(prisma.webhookDelivery.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ integrationId: "integration-1", status: "PENDING" }),
      }),
    );

    const job = deliveryQueue.enqueue.mock.calls[0]?.[0] as {
      attempt: number;
      body: string;
      deliveryId: string;
      headers: Record<string, string>;
      url: string;
    };
    const body = JSON.parse(job.body) as { timestamp: string };

    expect(job.attempt).toBe(1);
    expect(job.deliveryId).toBe("delivery-1");
    expect(job.url).toBe(WEBHOOK_URL);
    expect(job.headers[WEBHOOK_TIMESTAMP_HEADER]).toBe(body.timestamp);
    expect(job.headers[WEBHOOK_SIGNATURE_HEADER]).toBe(
      `v1=${computeWebhookSignature("signing-secret", body.timestamp, job.body)}`,
    );
    expect(job.headers["Content-Type"]).toBe("application/json");
  });

  it("records a failed delivery when enqueueing fails", async () => {
    const { deliveryQueue, prisma, service } = setup();
    deliveryQueue.enqueue.mockRejectedValue(new Error("Redis unavailable"));
    prisma.webhookDelivery.update.mockResolvedValue({
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      error: "Redis unavailable",
      event: "lead.created",
      id: "delivery-1",
      responseCode: null,
      status: "FAILED",
    });

    const result = await service.test("workspace-1", "integration-1", "lead.created");

    expect(result.status).toBe("FAILED");
    expect(result.error).toBe("Redis unavailable");
    expect(prisma.webhookDelivery.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "FAILED" }),
      }),
    );
  });

  it("rejects private webhook URLs before creating a delivery", async () => {
    const { deliveryQueue, prisma, service } = setup("http://127.0.0.1:8080/hook");

    await expect(service.test("workspace-1", "integration-1", "lead.created")).rejects.toThrow();
    expect(prisma.webhookDelivery.create).not.toHaveBeenCalled();
    expect(deliveryQueue.enqueue).not.toHaveBeenCalled();
  });

  it("lists scoped integrations and deliveries", async () => {
    const { prisma, service } = setup();
    prisma.integration.findFirst.mockResolvedValue({ id: "integration-1" });
    prisma.integration.create.mockResolvedValue({
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      id: "integration-1",
      name: "CRM",
      status: "ACTIVE",
      webhookUrl: WEBHOOK_URL,
    });
    prisma.webhookDelivery.findMany.mockResolvedValue([
      {
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        error: null,
        event: "lead.created",
        id: "delivery-1",
        responseCode: 200,
        status: "DELIVERED",
      },
    ]);

    const created = await service.create("workspace-1", "user-1", {
      name: "CRM",
      token: "secret",
      webhookUrl: WEBHOOK_URL,
    });
    const deliveries = await service.deliveries("workspace-1", "integration-1");
    const integrations = await service.list("workspace-1");

    expect(created.id).toBe("integration-1");
    expect(deliveries).toHaveLength(1);
    expect(integrations).toHaveLength(0);
  });
});
