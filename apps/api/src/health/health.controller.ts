import type { ServerResponse } from "node:http";

import { Controller, Get, Inject, Res } from "@nestjs/common";

import { Public } from "../common/auth/public.decorator";
import { SkipPermissions } from "../common/authorization/decorators/skip-permissions.decorator";
import { PrismaService } from "../infrastructure/database/prisma.service";
import { RedisHealthService } from "./redis-health.service";
import { WorkerHealthService } from "./worker-health.service";

type CheckResult = "ok" | "error";

type ReadinessPayload = {
  status: "ok" | "degraded";
  checks: { database: CheckResult; redis: CheckResult; upstash: CheckResult; copilot: CheckResult };
  background: { status: "ok" | "degraded"; worker: CheckResult; ai: CheckResult };
};

@SkipPermissions()
@Public()
@Controller("health")
export class HealthController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(RedisHealthService) private readonly redisHealth: RedisHealthService,
    @Inject(WorkerHealthService) private readonly workerHealth: WorkerHealthService,
  ) {}

  @Get()
  liveness(): { status: "ok"; uptime: number } {
    return { status: "ok", uptime: process.uptime() };
  }

  @Get("ready")
  async readiness(@Res({ passthrough: true }) response: ServerResponse): Promise<ReadinessPayload> {
    const [database, redisChecks, worker, ai, copilot] = await Promise.all([
      this.checkDatabase(),
      this.redisHealth.check(),
      this.workerHealth.check(),
      this.workerHealth.checkAi(),
      this.workerHealth.checkCopilot(),
    ]);

    const infrastructureReady =
      database === "ok" &&
      redisChecks.redis === "ok" &&
      redisChecks.upstash === "ok" &&
      copilot === "ok";
    const backgroundReady = worker.status === "ok" && ai === "ok";
    const status = infrastructureReady && backgroundReady ? "ok" : "degraded";

    response.statusCode = infrastructureReady ? 200 : 503;
    return {
      status,
      checks: { database, redis: redisChecks.redis, upstash: redisChecks.upstash, copilot },
      background: { status: backgroundReady ? "ok" : "degraded", worker: worker.status, ai },
    };
  }

  @Get("version")
  version(): { commit: string | null } {
    return { commit: process.env.RENDER_GIT_COMMIT ?? process.env.GIT_SHA ?? null };
  }

  private async checkDatabase(): Promise<CheckResult> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return "ok";
    } catch {
      return "error";
    }
  }
}
