import { Module } from "@nestjs/common";

import { HealthController } from "./health.controller";
import { MetricsController } from "./metrics.controller";
import { RedisHealthService } from "./redis-health.service";
import { WorkerHealthController } from "./worker-health.controller";
import { WorkerHealthService } from "./worker-health.service";

@Module({
  controllers: [HealthController, MetricsController, WorkerHealthController],
  providers: [RedisHealthService, WorkerHealthService],
})
export class HealthModule {}
