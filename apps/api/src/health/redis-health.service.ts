import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Redis } from "ioredis";

import { createRedisClient } from "../infrastructure/cache/redis.factory";
import { RedisService } from "../infrastructure/redis/redis.service";

const PING_TIMEOUT_MS = 2_000;
const CLOSE_TIMEOUT_MS = 500;

type RedisChecks = { redis: "ok" | "error"; upstash: "ok" | "error" };

@Injectable()
export class RedisHealthService {
  constructor(
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(RedisService) private readonly upstash: RedisService,
  ) {}

  /*
   * Two different Redis systems back the API: REDIS_URL powers readiness and the worker queue,
   * while Upstash REST holds sessions and rate limits. Both must be healthy for the API to serve
   * authenticated traffic, so readiness reports them separately.
   */
  async check(): Promise<RedisChecks> {
    const [redis, upstash] = await Promise.all([this.checkRedisUrl(), this.checkUpstash()]);
    return { redis, upstash };
  }

  private async checkUpstash(): Promise<"ok" | "error"> {
    try {
      await this.withTimeout(this.upstash.ping(), PING_TIMEOUT_MS, "Upstash ping timed out");
      return "ok";
    } catch {
      return "error";
    }
  }

  private async checkRedisUrl(): Promise<"ok" | "error"> {
    const url = this.config.get<string>("REDIS_URL");

    if (!url) {
      return "error";
    }

    /*
     * Open a dedicated lazy-connect client per probe and close it in `finally`: a health check
     * must never leave a second permanent Redis connection behind.
     */
    const client = createRedisClient(url);
    client.on("error", () => undefined);

    try {
      await this.withTimeout(client.ping(), PING_TIMEOUT_MS, "Redis ping timed out");
      return "ok";
    } catch {
      return "error";
    } finally {
      await this.close(client);
    }
  }

  private async close(client: Redis): Promise<void> {
    try {
      await this.withTimeout(client.quit(), CLOSE_TIMEOUT_MS, "Redis quit timed out");
    } catch {
      client.disconnect();
    }
  }

  private withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error(message)), ms);
    });

    return Promise.race([promise, timeout]).finally(() => {
      if (timer) {
        clearTimeout(timer);
      }
    });
  }
}
