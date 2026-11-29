import { resolve } from "node:path";

import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";

import { WorkerRuntime } from "./infrastructure/worker-runtime";
import { WebhookDeliveryProcessor } from "./processors/webhook-delivery.processor";
import { WebhookDeliveryResultQueue } from "./queues/webhook-delivery-result.queue";

@Module({
  imports: [
    ConfigModule.forRoot({
      cache: true,
      envFilePath: [resolve(process.cwd(), "../../.env"), resolve(process.cwd(), ".env")],
      isGlobal: true,
    }),
  ],
  providers: [WebhookDeliveryResultQueue, WebhookDeliveryProcessor, WorkerRuntime],
})
export class WorkerModule {}
