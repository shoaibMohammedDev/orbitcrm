import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { Queue, Worker, type Job } from "bullmq";

import { loadWorkerEnv } from "../config/env";
import { closeWithTimeout, parseBullMQConnection } from "../infrastructure/bullmq.connection";
import type { JobEnvelope } from "../jobs/job-envelope";
import {
  WEBHOOK_DELIVERY_MAX_ATTEMPTS,
  WORKER_CONCURRENCY,
  webhookDeliveryBackoffDelay,
  type WebhookDeliveryJobData,
} from "../jobs/webhook-delivery-job";
import { WebhookDeliveryProcessor } from "../processors/webhook-delivery.processor";
import { QUEUE_NAMES } from "../queues/queue.registry";
import { scheduledJobs } from "../schedules/schedule.registry";

@Injectable()
export class WorkerRuntime implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WorkerRuntime.name);
  private readonly workers: Worker[] = [];
  private readonly queues: Queue[] = [];

  constructor(
    @Inject(WebhookDeliveryProcessor) private readonly processor: WebhookDeliveryProcessor,
  ) {}

  async onModuleInit(): Promise<void> {
    const env = loadWorkerEnv();
    const connection = parseBullMQConnection(env.redisUrl);

    const worker = new Worker<WebhookDeliveryJobData>(
      QUEUE_NAMES.WEBHOOK_DELIVERIES,
      (job) => this.processor.process(this.toEnvelope(job)),
      { connection, concurrency: WORKER_CONCURRENCY },
    );

    worker.on("completed", (job) => {
      this.logger.log(`Webhook delivery job ${job.id ?? "unknown"} completed`);
    });
    worker.on("failed", (job, error) => {
      const attempt = (job?.attemptsMade ?? 0) + 1;
      this.logger.error(
        `Webhook delivery job ${job?.id ?? "unknown"} failed on attempt ${attempt}/${WEBHOOK_DELIVERY_MAX_ATTEMPTS} (next backoff ${webhookDeliveryBackoffDelay(attempt)}ms): ${error.message}`,
        error.stack,
      );
    });
    worker.on("error", (error) => {
      this.logger.error(`Webhook delivery worker error: ${error.message}`, error.stack);
    });

    this.workers.push(worker);

    if (scheduledJobs.length > 0) {
      const scheduler = new Queue("scheduler", { connection });
      for (const definition of scheduledJobs) {
        await scheduler.upsertJobScheduler(
          definition.name,
          { pattern: definition.expression },
          { name: definition.name },
        );
      }
      this.queues.push(scheduler);
    }
  }

  async onModuleDestroy(): Promise<void> {
    for (const worker of this.workers) {
      await closeWithTimeout(() => worker.close());
    }
    this.workers.length = 0;

    for (const queue of this.queues) {
      await closeWithTimeout(() => queue.close());
      await closeWithTimeout(() => queue.disconnect());
    }
    this.queues.length = 0;
  }

  private toEnvelope(job: Job<WebhookDeliveryJobData>): JobEnvelope<WebhookDeliveryJobData> {
    return {
      createdAt: new Date(job.timestamp).toISOString(),
      id: job.id ?? "",
      payload: { ...job.data, attempt: job.attemptsMade + 1 },
      type: job.name,
    };
  }
}
