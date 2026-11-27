import type { ServerResponse } from "node:http";

import { Controller, Get, Inject, Res } from "@nestjs/common";

import { Public } from "../common/auth/public.decorator";
import { SkipPermissions } from "../common/authorization/decorators/skip-permissions.decorator";
import { PrismaService } from "../infrastructure/database/prisma.service";
import { RedisHealthService } from "./redis-health.service";

type CheckResult = "ok" | "error";

type ReadinessPayload = {
  status: "ok" | "degraded";
  checks: { database: CheckResult; redis: CheckResult };
};

@SkipPermissions()
@Public()
@Controller("health")
export class HealthController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(RedisHealthService) private readonly redisHealth: RedisHealthService,
  ) {}

  @Get()
  liveness(): { status: "ok"; uptime: number } {
    return { status: "ok", uptime: process.uptime() };
  }

  @Get("ready")
  async readiness(@Res({ passthrough: true }) response: ServerResponse): Promise<ReadinessPayload> {
    const [database, redis] = await Promise.all([this.checkDatabase(), this.redisHealth.check()]);
    const status: "ok" | "degraded" = database === "ok" && redis === "ok" ? "ok" : "degraded";

    response.statusCode = status === "ok" ? 200 : 503;
    return { status, checks: { database, redis } };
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
