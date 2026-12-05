import { randomUUID } from "node:crypto";

import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import {
  WORKER_HEARTBEAT_KEY,
  type WorkerHeartbeat,
  type WorkerHeartbeatStatus,
} from "@orbitcrm/contracts";

import { loadWorkerEnv } from "../config/env";
import { QUEUE_NAMES } from "../queues/queue.registry";
import { WorkerRedisService } from "./worker-redis.service";

@Injectable()
export class WorkerHeartbeatService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WorkerHeartbeatService.name);
  private readonly workerId = randomUUID();
  private readonly startedAt = new Date().toISOString();
  private readonly intervalMs: number;
  private readonly ttlSeconds: number;
  private status: WorkerHeartbeatStatus = "starting";
  private lastJobCompletedAt: string | null = null;
  private lastJobFailedAt: string | null = null;
  private lastError: string | null = null;
  private stalledRecoveries = 0;
  private completedJobs = 0;
  private failedJobs = 0;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(@Inject(WorkerRedisService) private readonly redis: WorkerRedisService) {
    const env = loadWorkerEnv();
    this.intervalMs = env.heartbeatIntervalMs;
    this.ttlSeconds = env.heartbeatTtlSeconds;
  }

  onModuleInit(): void {
    void this.flush();
    this.timer = setInterval(() => void this.flush(), this.intervalMs);
    this.timer.unref();
  }

  markReady(): void {
    this.status = "ready";
    void this.flush();
  }

  markDraining(): void {
    this.status = "draining";
    void this.flush();
  }

  recordCompleted(): void {
    this.completedJobs += 1;
    this.lastJobCompletedAt = new Date().toISOString();
  }

  recordFailed(error: string): void {
    this.failedJobs += 1;
    this.lastJobFailedAt = new Date().toISOString();
    this.lastError = error;
  }

  recordStalled(jobId: string): void {
    this.stalledRecoveries += 1;
    this.lastError = `Stalled job ${jobId} recovered`;
    void this.flush();
  }

  recordRedisError(error: string): void {
    this.lastError = error;
    void this.flush();
  }

  snapshot(): WorkerHeartbeat {
    return {
      workerId: this.workerId,
      startedAt: this.startedAt,
      updatedAt: new Date().toISOString(),
      queue: QUEUE_NAMES.WEBHOOK_DELIVERIES,
      status: this.status,
      lastJobCompletedAt: this.lastJobCompletedAt,
      lastJobFailedAt: this.lastJobFailedAt,
      lastError: this.lastError,
      stalledRecoveries: this.stalledRecoveries,
      completedJobs: this.completedJobs,
      failedJobs: this.failedJobs,
    };
  }

  async flush(): Promise<void> {
    try {
      await this.redis.client.set(
        WORKER_HEARTBEAT_KEY,
        JSON.stringify(this.snapshot()),
        "EX",
        this.ttlSeconds,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Worker heartbeat update failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async stop(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
    this.status = "draining";
    await this.flush();
    try {
      await this.redis.client.del(WORKER_HEARTBEAT_KEY);
    } catch (error: unknown) {
      this.logger.error(
        `Worker heartbeat removal failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.stop();
  }
}
