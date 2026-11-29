import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { ThrottlerStorage } from "@nestjs/throttler";
import Redis from "ioredis";

type ThrottlerStorageRecord = {
  isBlocked: boolean;
  timeToBlockExpire: number;
  timeToExpire: number;
  totalHits: number;
};

const LUA_INCREMENT = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
local ttl = redis.call('PTTL', KEYS[1])
if current > tonumber(ARGV[2]) and tonumber(ARGV[3]) > 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[3])
  ttl = ARGV[3]
end
return { current, ttl }
`;

@Injectable()
export class ThrottlerRedisStorage implements ThrottlerStorage {
  private readonly redis: Redis | null;
  private readonly failClosed: boolean;
  private readonly local = new Map<string, { expiresAt: number; hits: number }>();

  constructor(@Inject(ConfigService) config: ConfigService) {
    const url = config.get<string>("REDIS_URL");
    this.failClosed = config.get<string>("NODE_ENV") === "production";
    this.redis = url
      ? new Redis(url, { enableOfflineQueue: false, maxRetriesPerRequest: 2 })
      : null;
  }

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const storageKey = `orbitcrm:throttle:${throttlerName}:${key}`;

    if (this.redis) {
      try {
        const result = (await this.redis.eval(
          LUA_INCREMENT,
          1,
          storageKey,
          ttl,
          limit,
          blockDuration,
        )) as [number, number];

        const hits = Number(result[0]);
        const timeToExpire = Math.max(0, Number(result[1]));

        return {
          isBlocked: hits > limit && blockDuration > 0,
          timeToBlockExpire: hits > limit && blockDuration > 0 ? blockDuration : 0,
          timeToExpire,
          totalHits: hits,
        };
      } catch {
        // In production a broken limiter must not silently become a per-process limiter.
        if (this.failClosed) {
          return {
            isBlocked: true,
            timeToBlockExpire: blockDuration || ttl,
            timeToExpire: ttl,
            totalHits: limit + 1,
          };
        }

        return this.incrementLocal(storageKey, ttl, limit, blockDuration);
      }
    }

    if (this.failClosed) {
      return {
        isBlocked: true,
        timeToBlockExpire: blockDuration || ttl,
        timeToExpire: ttl,
        totalHits: limit + 1,
      };
    }

    return this.incrementLocal(storageKey, ttl, limit, blockDuration);
  }

  private incrementLocal(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
  ): ThrottlerStorageRecord {
    const now = Date.now();
    const entry = this.local.get(key);

    if (this.local.size > 10000) {
      for (const [storedKey, value] of this.local) {
        if (value.expiresAt <= now) {
          this.local.delete(storedKey);
        }
      }
    }

    const current = entry && entry.expiresAt > now ? entry.hits + 1 : 1;
    const duration = current > limit && blockDuration > 0 ? blockDuration : ttl;
    const expiresAt = now + duration;
    this.local.set(key, { expiresAt, hits: current });

    return {
      isBlocked: current > limit && blockDuration > 0,
      timeToBlockExpire: current > limit && blockDuration > 0 ? blockDuration : 0,
      timeToExpire: Math.max(0, expiresAt - now),
      totalHits: current,
    };
  }
}
