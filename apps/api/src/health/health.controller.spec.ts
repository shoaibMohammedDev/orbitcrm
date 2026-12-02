import type { ServerResponse } from "node:http";

import type { PrismaService } from "../infrastructure/database/prisma.service";
import { HealthController } from "./health.controller";
import type { RedisHealthService } from "./redis-health.service";

describe("HealthController", () => {
  let controller: HealthController;
  let prisma: { $queryRaw: jest.Mock };
  let redisHealth: { check: jest.Mock };
  let response: ServerResponse;

  beforeEach(() => {
    prisma = { $queryRaw: jest.fn().mockResolvedValue([]) };
    redisHealth = { check: jest.fn().mockResolvedValue({ redis: "ok", upstash: "ok" }) };
    response = { statusCode: 200 } as unknown as ServerResponse;
    controller = new HealthController(
      prisma as unknown as PrismaService,
      redisHealth as unknown as RedisHealthService,
    );
  });

  it("returns 200 ok when Postgres, Redis and Upstash are healthy", async () => {
    const payload = await controller.readiness(response);

    expect(payload).toEqual({
      status: "ok",
      checks: { database: "ok", redis: "ok", upstash: "ok" },
    });
    expect(response.statusCode).toBe(200);
    expect(prisma.$queryRaw).toHaveBeenCalled();
    expect(redisHealth.check).toHaveBeenCalled();
  });

  it("returns 503 degraded when the database check fails", async () => {
    prisma.$queryRaw.mockRejectedValue(new Error("database unavailable"));

    const payload = await controller.readiness(response);

    expect(payload).toEqual({
      status: "degraded",
      checks: { database: "error", redis: "ok", upstash: "ok" },
    });
    expect(response.statusCode).toBe(503);
  });

  it("returns 503 degraded when the Redis URL check fails", async () => {
    redisHealth.check.mockResolvedValue({ redis: "error", upstash: "ok" });

    const payload = await controller.readiness(response);

    expect(payload).toEqual({
      status: "degraded",
      checks: { database: "ok", redis: "error", upstash: "ok" },
    });
    expect(response.statusCode).toBe(503);
  });

  it("returns 503 degraded when the Upstash check fails", async () => {
    redisHealth.check.mockResolvedValue({ redis: "ok", upstash: "error" });

    const payload = await controller.readiness(response);

    expect(payload).toEqual({
      status: "degraded",
      checks: { database: "ok", redis: "ok", upstash: "error" },
    });
    expect(response.statusCode).toBe(503);
  });

  it("returns 503 degraded when both Redis systems fail", async () => {
    redisHealth.check.mockResolvedValue({ redis: "error", upstash: "error" });

    const payload = await controller.readiness(response);

    expect(payload.status).toBe("degraded");
    expect(response.statusCode).toBe(503);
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
