import type { ServerResponse } from "node:http";

import { Controller, Get, Headers, Inject, Res } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { Public } from "../common/auth/public.decorator";
import { SkipPermissions } from "../common/authorization/decorators/skip-permissions.decorator";
import {
  metricsRegistry,
  webhookQueueJobs,
  workerAlive,
  workerHeartbeatAgeSeconds,
} from "./metrics";
import { assertMetricsToken } from "./metrics-token";
import { WorkerHealthService } from "./worker-health.service";

@Controller()
export class MetricsController {
  constructor(
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(WorkerHealthService) private readonly workerHealth: WorkerHealthService,
  ) {}

  @Public()
  @SkipPermissions()
  @Get("metrics")
  async metrics(
    @Headers("authorization") authorization: string | undefined,
    @Res() response: ServerResponse,
  ): Promise<void> {
    assertMetricsToken(
      this.config.get<string>("METRICS_TOKEN"),
      this.config.get<string>("NODE_ENV") === "production",
      authorization,
    );

    await this.refreshWorkerMetrics();

    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Content-Type", metricsRegistry.contentType);
    response.end(await metricsRegistry.metrics());
  }

  private async refreshWorkerMetrics(): Promise<void> {
    const [health, counts] = await Promise.all([
      this.workerHealth.check(),
      this.workerHealth.counts(),
    ]);
    workerAlive.set(health.status === "ok" ? 1 : 0);
    workerHeartbeatAgeSeconds.set(health.ageMs === null ? -1 : health.ageMs / 1000);
    if (counts) {
      for (const [state, value] of Object.entries(counts)) {
        webhookQueueJobs.set({ state }, value);
      }
    }
  }
}
