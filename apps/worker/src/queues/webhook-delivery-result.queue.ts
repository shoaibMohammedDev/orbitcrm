import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { Queue } from "bullmq";

import { loadWorkerEnv } from "../config/env";
import { clientConnectionOptions, closeWithTimeout } from "../infrastructure/bullmq.connection";
import {
  WEBHOOK_DELIVERY_RESULT_JOB_NAME,
  type WebhookDeliveryResultData,
} from "../jobs/webhook-delivery-job";
import { QUEUE_NAMES } from "./queue.registry";

@Injectable()
export class WebhookDeliveryResultQueue implements OnModuleDestroy {
  private readonly queue: Queue<WebhookDeliveryResultData>;

  constructor() {
    const env = loadWorkerEnv();
    this.queue = new Queue<WebhookDeliveryResultData>(QUEUE_NAMES.WEBHOOK_DELIVERY_RESULTS, {
      connection: clientConnectionOptions(env.redisUrl),
      defaultJobOptions: { attempts: 1, removeOnComplete: 1000, removeOnFail: 1000 },
    });
  }

  async publish(data: WebhookDeliveryResultData): Promise<void> {
    await this.queue.add(WEBHOOK_DELIVERY_RESULT_JOB_NAME, data, {
      jobId: `${data.deliveryId}:${data.attempt}:${data.status}`,
    });
  }

  async onModuleDestroy(): Promise<void> {
    await closeWithTimeout(() => this.queue.close());
    await closeWithTimeout(() => this.queue.disconnect());
  }
}
