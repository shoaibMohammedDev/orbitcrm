import { resolve } from "node:path";

import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";

import { validateWorkerConfig } from "./config/env";
import { DeliveryIdempotencyService } from "./infrastructure/delivery-idempotency.service";
import { WorkerHeartbeatService } from "./infrastructure/worker-heartbeat.service";
import { WorkerRedisService } from "./infrastructure/worker-redis.service";
import { WorkerRuntime } from "./infrastructure/worker-runtime";
import { WebhookDeliveryProcessor } from "./processors/webhook-delivery.processor";
import { WebhookDeliveryResultQueue } from "./queues/webhook-delivery-result.queue";

@Module({
  imports: [
    ConfigModule.forRoot({
      cache: true,
      envFilePath: [resolve(process.cwd(), "../../.env"), resolve(process.cwd(), ".env")],
      isGlobal: true,
      validate: validateWorkerConfig,
    }),
  ],
  providers: [
    WorkerRedisService,
    WorkerHeartbeatService,
    DeliveryIdempotencyService,
    WebhookDeliveryResultQueue,
    WebhookDeliveryProcessor,
    WorkerRuntime,
  ],
})
export class WorkerModule {}
