import { createRedisClient } from "../infrastructure/cache/redis.factory";
import { WorkerHealthService } from "./worker-health.service";

jest.mock("../infrastructure/cache/redis.factory", () => ({
  createRedisClient: jest.fn(),
}));

jest.mock("bullmq", () => ({
  Queue: jest.fn(),
}));

describe("WorkerHealthService", () => {
  const originalFetch = global.fetch;
  let client: { get: jest.Mock; quit: jest.Mock; on: jest.Mock; disconnect: jest.Mock };
  let service: WorkerHealthService;

  beforeEach(() => {
    client = {
      get: jest.fn(),
      quit: jest.fn().mockResolvedValue(undefined),
      on: jest.fn(),
      disconnect: jest.fn(),
    };
    (createRedisClient as unknown as jest.Mock).mockReturnValue(client);
    service = new WorkerHealthService({
      get: (key: string) =>
        ({
          REDIS_URL: "redis://localhost:6379",
          WORKER_HEARTBEAT_TTL_SECONDS: "30",
        })[key],
    } as never);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.clearAllMocks();
  });

  it("reports a missing heartbeat as unhealthy", async () => {
    client.get.mockResolvedValue(null);

    expect(await service.check()).toEqual({
      status: "error",
      stale: true,
      heartbeat: null,
      ageMs: null,
      reason: "missing",
    });
    expect(client.quit).toHaveBeenCalled();
  });

  it("treats a fresh heartbeat as alive", async () => {
    client.get.mockResolvedValue(
      JSON.stringify({ updatedAt: new Date().toISOString(), status: "ready" }),
    );

    const health = await service.check();

    expect(health.status).toBe("ok");
    expect(health.stale).toBe(false);
    expect(health.ageMs).toBeGreaterThanOrEqual(0);
  });

  it("treats an expired heartbeat as stale", async () => {
    client.get.mockResolvedValue(
      JSON.stringify({ updatedAt: new Date(Date.now() - 120_000).toISOString(), status: "ready" }),
    );

    const health = await service.check();

    expect(health.status).toBe("error");
    expect(health.reason).toBe("stale");
  });

  it("treats corrupt data and Redis errors as unhealthy", async () => {
    client.get.mockResolvedValueOnce("not-json").mockRejectedValueOnce(new Error("redis down"));

    expect((await service.check()).reason).toBe("invalid");
    expect((await service.check()).reason).toBe("redis_unavailable");
    expect(client.quit).toHaveBeenCalledTimes(2);
  });
});
