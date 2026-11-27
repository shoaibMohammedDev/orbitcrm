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
    redisHealth = { check: jest.fn().mockResolvedValue("ok") };
    response = { statusCode: 200 } as unknown as ServerResponse;
    controller = new HealthController(
      prisma as unknown as PrismaService,
      redisHealth as unknown as RedisHealthService,
    );
  });

  it("returns 200 ok when both Postgres and Redis are healthy", async () => {
    const payload = await controller.readiness(response);

    expect(payload).toEqual({
      status: "ok",
      checks: { database: "ok", redis: "ok" },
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
      checks: { database: "error", redis: "ok" },
    });
    expect(response.statusCode).toBe(503);
  });

  it("returns 503 degraded when the Redis check fails", async () => {
    redisHealth.check.mockResolvedValue("error");

    const payload = await controller.readiness(response);

    expect(payload).toEqual({
      status: "degraded",
      checks: { database: "ok", redis: "error" },
    });
    expect(response.statusCode).toBe(503);
  });
});
