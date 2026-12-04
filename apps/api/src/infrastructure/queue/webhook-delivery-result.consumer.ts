import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Worker } from "bullmq";

import { PrismaService } from "../database/prisma.service";
import { closeWithTimeout } from "./close";
import { redisConnectionOptions } from "./redis-connection";
import {
  WEBHOOK_DELIVERY_RESULT_QUEUE,
  type WebhookDeliveryResultData,
} from "./webhook-delivery-job";

@Injectable()
export class WebhookDeliveryResultConsumer implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WebhookDeliveryResultConsumer.name);
  private readonly connection: ReturnType<typeof redisConnectionOptions>;
  private readonly concurrency: number;
  private worker: Worker<WebhookDeliveryResultData> | null = null;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ConfigService) config: ConfigService,
  ) {
    this.connection = redisConnectionOptions(config);
    const configured = Number(config.get("WEBHOOK_RESULT_CONCURRENCY"));
    this.concurrency = Number.isSafeInteger(configured) && configured > 0 ? configured : 3;
  }

  async onModuleInit(): Promise<void> {
    this.worker = new Worker<WebhookDeliveryResultData>(
      WEBHOOK_DELIVERY_RESULT_QUEUE,
      async (job) => {
        await this.record(job.data);
      },
      { connection: this.connection, concurrency: this.concurrency },
    );

    this.worker.on("completed", (job) => {
      this.logger.log(`Recorded webhook delivery ${job.data.deliveryId}`);
    });
    this.worker.on("failed", (job, error) => {
      this.logger.error(
        `Webhook delivery result job ${job?.id ?? "unknown"} failed: ${error.message}`,
        error.stack,
      );
    });
    this.worker.on("error", (error) => {
      this.logger.error(`Webhook delivery result worker error: ${error.message}`, error.stack);
    });
  }

  async onModuleDestroy(): Promise<void> {
    if (this.worker) {
      await closeWithTimeout(() => this.worker?.close() ?? Promise.resolve());
    }
    this.worker = null;
  }

  private async record(data: WebhookDeliveryResultData): Promise<void> {
    if (!data.final && data.status === "PENDING") return;

    try {
      await this.prisma.webhookDelivery.update({
        data: { error: data.error, responseCode: data.responseCode, status: data.status },
        where: { id: data.deliveryId },
      });
    } catch (error) {
      this.logger.error(
        `Could not record webhook delivery ${data.deliveryId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
    }
  }
}
