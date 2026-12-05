import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { Queue, Worker, type Job } from "bullmq";

import { loadWorkerEnv } from "../config/env";
import { closeWithTimeout, workerConnectionOptions } from "../infrastructure/bullmq.connection";
import { WorkerHeartbeatService } from "../infrastructure/worker-heartbeat.service";
import type { JobEnvelope } from "../jobs/job-envelope";
import {
  WEBHOOK_DELIVERY_MAX_ATTEMPTS,
  webhookDeliveryBackoffDelay,
  type WebhookDeliveryJobData,
} from "../jobs/webhook-delivery-job";
import { WebhookDeliveryProcessor } from "../processors/webhook-delivery.processor";
import { QUEUE_NAMES } from "../queues/queue.registry";
import { scheduledJobs } from "../schedules/schedule.registry";

const STALLED_INTERVAL_MS = 30_000;
const MAX_STALLED_COUNT = 2;
const LOCK_DURATION_MS = 30_000;
const DRAIN_DELAY_MS = 5_000;
const WORKER_CLOSE_TIMEOUT_MS = 12_000;

@Injectable()
export class WorkerRuntime implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WorkerRuntime.name);
  private readonly workers: Worker[] = [];
  private readonly queues: Queue[] = [];

  constructor(
    @Inject(WebhookDeliveryProcessor) private readonly processor: WebhookDeliveryProcessor,
    @Inject(WorkerHeartbeatService) private readonly heartbeat: WorkerHeartbeatService,
  ) {}

  async onModuleInit(): Promise<void> {
    const env = loadWorkerEnv();

    const worker = new Worker<WebhookDeliveryJobData>(
      QUEUE_NAMES.WEBHOOK_DELIVERIES,
      (job) => this.processor.process(this.toEnvelope(job)),
      {
        connection: workerConnectionOptions(env.redisUrl),
        concurrency: env.workerConcurrency,
        stalledInterval: STALLED_INTERVAL_MS,
        maxStalledCount: MAX_STALLED_COUNT,
        lockDuration: LOCK_DURATION_MS,
        drainDelay: DRAIN_DELAY_MS,
        removeOnComplete: { count: 1000 },
        removeOnFail: { count: 5000 },
      },
    );

    worker.on("ready", () => {
      this.heartbeat.markReady();
      this.logger.log("Webhook delivery worker connected to Redis");
    });
    worker.on("completed", (job) => {
      this.heartbeat.recordCompleted();
      this.logger.log(`Webhook delivery job ${job.id ?? "unknown"} completed`);
    });
    worker.on("failed", (job, error) => {
      const attempt = (job?.attemptsMade ?? 0) + 1;
      this.heartbeat.recordFailed(error.message);
      this.logger.error(
        `Webhook delivery job ${job?.id ?? "unknown"} failed on attempt ${attempt}/${WEBHOOK_DELIVERY_MAX_ATTEMPTS} (next backoff ${webhookDeliveryBackoffDelay(attempt)}ms): ${error.message}`,
        error.stack,
      );
    });
    worker.on("stalled", (jobId) => {
      this.heartbeat.recordStalled(jobId);
      this.logger.warn(`Webhook delivery job ${jobId} stalled; BullMQ will recover it`);
    });
    worker.on("error", (error) => {
      this.heartbeat.recordRedisError(error.message);
      this.logger.error(`Webhook delivery worker error: ${error.message}`, error.stack);
    });

    this.workers.push(worker);

    if (scheduledJobs.length > 0) {
      const scheduler = new Queue("scheduler", {
        connection: workerConnectionOptions(env.redisUrl),
      });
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
    this.heartbeat.markDraining();

    for (const worker of this.workers) {
      await closeWithTimeout(() => worker.close(), WORKER_CLOSE_TIMEOUT_MS);
    }
    this.workers.length = 0;

    for (const queue of this.queues) {
      await closeWithTimeout(() => queue.close());
      await closeWithTimeout(() => queue.disconnect());
    }
    this.queues.length = 0;

    await this.heartbeat.stop();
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
