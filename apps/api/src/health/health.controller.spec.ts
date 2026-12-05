import type { ServerResponse } from "node:http";

import type { PrismaService } from "../infrastructure/database/prisma.service";
import { HealthController } from "./health.controller";
import type { RedisHealthService } from "./redis-health.service";
import type { WorkerHealthService } from "./worker-health.service";

describe("HealthController", () => {
  let controller: HealthController;
  let prisma: { $queryRaw: jest.Mock };
  let redisHealth: { check: jest.Mock };
  let workerHealth: { check: jest.Mock; checkAi: jest.Mock; checkCopilot: jest.Mock };
  let response: ServerResponse;

  const healthyWorker = {
    status: "ok",
    stale: false,
    heartbeat: null,
    ageMs: 100,
    reason: null,
  };

  beforeEach(() => {
    prisma = { $queryRaw: jest.fn().mockResolvedValue([]) };
    redisHealth = { check: jest.fn().mockResolvedValue({ redis: "ok", upstash: "ok" }) };
    workerHealth = {
      check: jest.fn().mockResolvedValue(healthyWorker),
      checkAi: jest.fn().mockResolvedValue("ok"),
      checkCopilot: jest.fn().mockResolvedValue("ok"),
    };
    response = { statusCode: 200 } as unknown as ServerResponse;
    controller = new HealthController(
      prisma as unknown as PrismaService,
      redisHealth as unknown as RedisHealthService,
      workerHealth as unknown as WorkerHealthService,
    );
  });

  it("returns 200 ok when all dependencies are healthy", async () => {
    const payload = await controller.readiness(response);

    expect(payload).toEqual({
      status: "ok",
      checks: { database: "ok", redis: "ok", upstash: "ok", copilot: "ok" },
      background: { status: "ok", worker: "ok", ai: "ok" },
    });
    expect(response.statusCode).toBe(200);
    expect(prisma.$queryRaw).toHaveBeenCalled();
    expect(redisHealth.check).toHaveBeenCalled();
    expect(workerHealth.check).toHaveBeenCalled();
    expect(workerHealth.checkAi).toHaveBeenCalled();
    expect(workerHealth.checkCopilot).toHaveBeenCalled();
  });

  it("returns 503 when the database check fails", async () => {
    prisma.$queryRaw.mockRejectedValue(new Error("database unavailable"));

    const payload = await controller.readiness(response);

    expect(payload.checks.database).toBe("error");
    expect(response.statusCode).toBe(503);
  });

  it("returns 503 when the Redis URL check fails", async () => {
    redisHealth.check.mockResolvedValue({ redis: "error", upstash: "ok" });

    const payload = await controller.readiness(response);

    expect(payload.checks.redis).toBe("error");
    expect(response.statusCode).toBe(503);
  });

  it("returns 503 when the Upstash check fails", async () => {
    redisHealth.check.mockResolvedValue({ redis: "ok", upstash: "error" });

    const payload = await controller.readiness(response);

    expect(payload.checks.upstash).toBe("error");
    expect(response.statusCode).toBe(503);
  });

  it("returns 503 when the copilot check fails", async () => {
    workerHealth.checkCopilot.mockResolvedValue("error");

    const payload = await controller.readiness(response);

    expect(payload.checks.copilot).toBe("error");
    expect(response.statusCode).toBe(503);
  });

  it("reports degraded background status with HTTP 200 when only the worker is unavailable", async () => {
    workerHealth.check.mockResolvedValue({
      status: "error",
      stale: true,
      heartbeat: null,
      ageMs: 120_000,
      reason: "stale",
    });

    const payload = await controller.readiness(response);

    expect(payload.status).toBe("degraded");
    expect(payload.background).toEqual({ status: "degraded", worker: "error", ai: "ok" });
    expect(response.statusCode).toBe(200);
  });

  it("reports degraded background status with HTTP 200 when only the AI service is unavailable", async () => {
    workerHealth.checkAi.mockResolvedValue("error");

    const payload = await controller.readiness(response);

    expect(payload.status).toBe("degraded");
    expect(payload.background.ai).toBe("error");
    expect(response.statusCode).toBe(200);
  });

  it("returns 503 when both infrastructure and background checks fail", async () => {
    redisHealth.check.mockResolvedValue({ redis: "error", upstash: "error" });
    workerHealth.check.mockResolvedValue({
      status: "error",
      stale: true,
      heartbeat: null,
      ageMs: null,
      reason: "missing",
    });

    const payload = await controller.readiness(response);

    expect(payload.status).toBe("degraded");
    expect(response.statusCode).toBe(503);
  });

  it("keeps liveness independent of dependencies", () => {
    expect(controller.liveness()).toEqual({ status: "ok", uptime: expect.any(Number) });
  });

  it("reports the deployed commit when the platform provides it", () => {
    const previous = process.env.RENDER_GIT_COMMIT;
    process.env.RENDER_GIT_COMMIT = "abc123";

    try {
      expect(controller.version()).toEqual({ commit: "abc123" });
    } finally {
      if (previous === undefined) {
        delete process.env.RENDER_GIT_COMMIT;
      } else {
        process.env.RENDER_GIT_COMMIT = previous;
      }
    }
  });
});
