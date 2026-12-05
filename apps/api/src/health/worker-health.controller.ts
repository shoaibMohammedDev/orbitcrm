import type { ServerResponse } from "node:http";

import { Controller, Get, Headers, Inject, Res } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { Public } from "../common/auth/public.decorator";
import { SkipPermissions } from "../common/authorization/decorators/skip-permissions.decorator";
import { assertMetricsToken } from "./metrics-token";
import { WorkerHealthService } from "./worker-health.service";

@Public()
@SkipPermissions()
@Controller("health")
export class WorkerHealthController {
  constructor(
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(WorkerHealthService) private readonly workerHealth: WorkerHealthService,
  ) {}

  @Get("worker")
  async worker(
    @Headers("authorization") authorization: string | undefined,
    @Res() response: ServerResponse,
  ): Promise<void> {
    this.authorize(authorization);
    const [health, counts] = await Promise.all([
      this.workerHealth.check(),
      this.workerHealth.counts(),
    ]);

    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.end(JSON.stringify({ ...health, counts }));
  }

  @Get("ai")
  async ai(
    @Headers("authorization") authorization: string | undefined,
    @Res() response: ServerResponse,
  ): Promise<void> {
    this.authorize(authorization);

    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.end(JSON.stringify({ status: await this.workerHealth.checkAi() }));
  }

  private authorize(authorization: string | undefined): void {
    assertMetricsToken(
      this.config.get<string>("METRICS_TOKEN"),
      this.config.get<string>("NODE_ENV") === "production",
      authorization,
    );
  }
}
