import { Module } from "@nestjs/common";

import { HealthController } from "./health.controller";
import { MetricsController } from "./metrics.controller";
import { RedisHealthService } from "./redis-health.service";

@Module({
  controllers: [HealthController, MetricsController],
  providers: [RedisHealthService],
})
export class HealthModule {}
