import { Inject, Injectable, type OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Queue } from "bullmq";

import { closeWithTimeout } from "./close";
import { redisConnectionOptions } from "./redis-connection";
import {
  WEBHOOK_DELIVERY_JOB_NAME,
  WEBHOOK_DELIVERY_QUEUE,
  type WebhookDeliveryJobData,
  webhookDeliveryJobId,
  webhookDeliveryJobOptions,
} from "./webhook-delivery-job";

@Injectable()
export class WebhookDeliveryQueue implements OnModuleDestroy {
  private readonly queue: Queue<WebhookDeliveryJobData>;

  constructor(@Inject(ConfigService) config: ConfigService) {
    this.queue = new Queue<WebhookDeliveryJobData>(WEBHOOK_DELIVERY_QUEUE, {
      connection: redisConnectionOptions(config),
    });
  }

  async enqueue(data: WebhookDeliveryJobData): Promise<string> {
    const job = await this.queue.add(WEBHOOK_DELIVERY_JOB_NAME, data, {
      ...webhookDeliveryJobOptions,
      jobId: webhookDeliveryJobId(data.deliveryId),
    });

    return job.id ?? "";
  }

  async onModuleDestroy(): Promise<void> {
    await closeWithTimeout(() => this.queue.close());
    await closeWithTimeout(() => this.queue.disconnect());
  }
}
