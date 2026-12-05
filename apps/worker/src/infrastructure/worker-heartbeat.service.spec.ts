import { Logger } from "@nestjs/common";
import { WORKER_HEARTBEAT_KEY, type WorkerHeartbeat } from "@orbitcrm/contracts";

import type { WorkerRedisService } from "./worker-redis.service";
import { WorkerHeartbeatService } from "./worker-heartbeat.service";

describe("WorkerHeartbeatService", () => {
  const original = { ...process.env };
  let client: { set: jest.Mock; del: jest.Mock };
  let service: WorkerHeartbeatService;

  beforeEach(() => {
    process.env = { ...original, REDIS_URL: "redis://localhost:6379" };
    client = {
      set: jest.fn().mockResolvedValue("OK"),
      del: jest.fn().mockResolvedValue(1),
    };
    service = new WorkerHeartbeatService({ client } as unknown as WorkerRedisService);
  });

  afterEach(() => {
    process.env = { ...original };
    jest.restoreAllMocks();
  });

  it("writes an expiring heartbeat with a stable worker id", async () => {
    service.markReady();
    service.recordCompleted();
    await service.flush();

    const [key, value, mode, ttl] = client.set.mock.calls.at(-1) ?? [];
    expect(key).toBe(WORKER_HEARTBEAT_KEY);
    expect(mode).toBe("EX");
    expect(ttl).toBeGreaterThanOrEqual(30);

    const heartbeat = JSON.parse(String(value)) as WorkerHeartbeat;
    expect(heartbeat.status).toBe("ready");
    expect(heartbeat.completedJobs).toBe(1);
    expect(heartbeat.lastJobCompletedAt).not.toBeNull();
    expect(heartbeat.workerId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("tracks errors and stalled recoveries", async () => {
    service.recordRedisError("connection lost");
    service.recordStalled("job-1");
    service.recordFailed("delivery failed");

    const heartbeat = service.snapshot();

    expect(heartbeat.lastError).toBe("delivery failed");
    expect(heartbeat.stalledRecoveries).toBe(1);
    expect(heartbeat.failedJobs).toBe(1);
    expect(heartbeat.lastJobFailedAt).not.toBeNull();
  });

  it("logs heartbeat failures without throwing", async () => {
    const error = jest.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    client.set.mockRejectedValue(new Error("redis unavailable"));

    await expect(service.flush()).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith(expect.stringContaining("heartbeat update failed"));
  });

  it("deletes the key when stopping", async () => {
    await service.stop();

    expect(client.del).toHaveBeenCalledWith(WORKER_HEARTBEAT_KEY);
    expect(service.snapshot().status).toBe("draining");
  });
});
