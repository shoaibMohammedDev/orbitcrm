import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Queue } from "bullmq";
import {
  WORKER_HEARTBEAT_KEY,
  type WorkerHeartbeat,
  type WorkerHealthStatus,
  type WorkerQueueCounts,
} from "@orbitcrm/contracts";
import type { Redis } from "ioredis";

import { createRedisClient } from "../infrastructure/cache/redis.factory";
import { WEBHOOK_DELIVERY_QUEUE } from "../infrastructure/queue/webhook-delivery-job";
import { closeWithTimeout } from "../infrastructure/queue/close";
import { redisConnectionOptions } from "../infrastructure/queue/redis-connection";

const READ_TIMEOUT_MS = 2_000;
const CLOSE_TIMEOUT_MS = 500;
const DEFAULT_HEARTBEAT_TTL_SECONDS = 30;
const AI_TIMEOUT_MS = 2_000;
const COPILOT_TIMEOUT_MS = 3_000;

@Injectable()
export class WorkerHealthService {
  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  async check(): Promise<WorkerHealthStatus> {
    const url = this.config.get<string>("REDIS_URL")?.trim();
    if (!url) {
      return {
        status: "error",
        stale: true,
        heartbeat: null,
        ageMs: null,
        reason: "redis_unconfigured",
      };
    }

    const client = createRedisClient(url);
    client.on("error", () => undefined);

    try {
      const raw = await this.withTimeout(client.get(WORKER_HEARTBEAT_KEY), READ_TIMEOUT_MS);
      if (!raw) {
        return { status: "error", stale: true, heartbeat: null, ageMs: null, reason: "missing" };
      }

      let heartbeat: WorkerHeartbeat;
      try {
        heartbeat = JSON.parse(raw) as WorkerHeartbeat;
      } catch {
        return { status: "error", stale: true, heartbeat: null, ageMs: null, reason: "invalid" };
      }

      const updated = Date.parse(heartbeat.updatedAt);
      const ageMs = Number.isFinite(updated) ? Date.now() - updated : null;
      const ttlMs = this.heartbeatTtlSeconds() * 1000;
      const stale = ageMs === null || ageMs < 0 || ageMs > ttlMs;

      return {
        status: stale ? "error" : "ok",
        stale,
        heartbeat,
        ageMs,
        reason: stale ? "stale" : null,
      };
    } catch {
      return {
        status: "error",
        stale: true,
        heartbeat: null,
        ageMs: null,
        reason: "redis_unavailable",
      };
    } finally {
      await this.close(client);
    }
  }

  async counts(): Promise<WorkerQueueCounts | null> {
    const queue = new Queue(WEBHOOK_DELIVERY_QUEUE, {
      connection: redisConnectionOptions(this.config),
    });

    try {
      const counts = await this.withTimeout(
        queue.getJobCounts("waiting", "active", "failed", "delayed"),
        READ_TIMEOUT_MS,
      );
      return {
        waiting: counts.waiting ?? 0,
        active: counts.active ?? 0,
        failed: counts.failed ?? 0,
        delayed: counts.delayed ?? 0,
      };
    } catch {
      return null;
    } finally {
      await closeWithTimeout(() => queue.close());
      await closeWithTimeout(() => queue.disconnect());
    }
  }

  async checkAi(): Promise<"ok" | "error"> {
    const baseUrl = process.env.AI_COPILOT_URL?.replace(/\/+$/, "");
    if (!baseUrl) return "error";

    try {
      const response = await fetch(`${baseUrl}/health`, {
        headers: { "x-ai-internal-token": process.env.AI_INTERNAL_TOKEN ?? "" },
        signal: AbortSignal.timeout(AI_TIMEOUT_MS),
      });
      if (!response.ok) return "error";
      const payload = (await response.json()) as { status?: string };
      return payload.status === "healthy" ? "ok" : "error";
    } catch {
      return "error";
    }
  }

  async checkCopilot(): Promise<"ok" | "error"> {
    const baseUrl = process.env.AI_COPILOT_URL?.replace(/\/+$/, "");
    if (!baseUrl) return "error";

    try {
      const response = await fetch(`${baseUrl}/health/ready`, {
        headers: { "x-ai-internal-token": process.env.AI_INTERNAL_TOKEN ?? "" },
        signal: AbortSignal.timeout(COPILOT_TIMEOUT_MS),
      });
      if (!response.ok) return "error";
      const payload = (await response.json()) as { status?: string; database?: string };
      return payload.status === "ok" && payload.database === "ok" ? "ok" : "error";
    } catch {
      return "error";
    }
  }

  private heartbeatTtlSeconds(): number {
    const configured = Number(this.config.get<string>("WORKER_HEARTBEAT_TTL_SECONDS"));
    return Number.isSafeInteger(configured) && configured >= 10
      ? configured
      : DEFAULT_HEARTBEAT_TTL_SECONDS;
  }

  private async close(client: Redis): Promise<void> {
    try {
      await this.withTimeout(client.quit(), CLOSE_TIMEOUT_MS);
    } catch {
      client.disconnect();
    }
  }

  private withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error("health check timed out")), ms);
    });

    return Promise.race([promise, timeout]).finally(() => {
      if (timer) clearTimeout(timer);
    });
  }
}
