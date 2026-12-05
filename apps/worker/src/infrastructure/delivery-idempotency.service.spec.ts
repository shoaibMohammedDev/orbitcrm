import type { WorkerRedisService } from "./worker-redis.service";
import { DeliveryIdempotencyService } from "./delivery-idempotency.service";

describe("DeliveryIdempotencyService", () => {
  let client: { set: jest.Mock; get: jest.Mock };
  let service: DeliveryIdempotencyService;

  beforeEach(() => {
    client = { set: jest.fn(), get: jest.fn() };
    service = new DeliveryIdempotencyService({ client } as unknown as WorkerRedisService);
  });

  it("claims an attempt with NX and a bounded TTL", async () => {
    client.set.mockResolvedValue("OK");

    expect(await service.claim("delivery-1", 1)).toBe(true);
    expect(client.set).toHaveBeenCalledWith(
      "orbitcrm:webhook:claim:delivery-1:1",
      "1",
      "PX",
      60_000,
      "NX",
    );

    client.set.mockResolvedValue(null);
    expect(await service.claim("delivery-1", 1)).toBe(false);
  });

  it("takes over an unowned claim", async () => {
    client.set.mockResolvedValue("OK");

    await service.takeover("delivery-1", 2);

    expect(client.set).toHaveBeenCalledWith(
      "orbitcrm:webhook:claim:delivery-1:2",
      "1",
      "PX",
      60_000,
    );
  });

  it("reads and writes a short-lived outcome", async () => {
    const outcome = {
      attempt: 1,
      deliveryId: "delivery-1",
      error: null,
      final: true,
      responseCode: 200,
      status: "DELIVERED" as const,
    };
    await service.saveOutcome(outcome);

    expect(client.set).toHaveBeenCalledWith(
      "orbitcrm:webhook:outcome:delivery-1",
      JSON.stringify(outcome),
      "EX",
      900,
    );

    client.get.mockResolvedValue(JSON.stringify(outcome));
    expect(await service.outcome("delivery-1")).toEqual(outcome);
  });

  it("treats a missing or corrupt outcome as absent", async () => {
    client.get.mockResolvedValueOnce(null).mockResolvedValueOnce("not-json");

    expect(await service.outcome("delivery-1")).toBeNull();
    expect(await service.outcome("delivery-1")).toBeNull();
  });
});
