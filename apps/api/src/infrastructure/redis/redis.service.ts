import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Redis } from "@upstash/redis";
import { LocalRedisClient } from "./local-redis.client";

const SESSION_KEY_PREFIX = "orbitcrm:session";
const USER_SESSIONS_KEY_PREFIX = "orbitcrm:user-sessions";
// The index must outlive an idle session long enough to revoke it, but must not accumulate
// stale token hashes forever. Matches the absolute session lifetime.
const USER_SESSION_INDEX_TTL_SECONDS = 7 * 24 * 60 * 60;

/*
 * Upstash Redis (REST) client. This service is the sole source of truth for active session
 * validity and the backing store for distributed rate limiting. All methods fail closed: if
 * Upstash is unreachable the underlying client throws and the error propagates to the caller
 * (the auth guard and rate-limit guard convert that into a 503/500 rather than bypassing the
 * security control).
 */
@Injectable()
export class RedisService {
  private readonly redis: Redis | LocalRedisClient;

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {
    const url = this.config.get<string>("UPSTASH_REDIS_REST_URL");
    const token = this.config.get<string>("UPSTASH_REDIS_REST_TOKEN");
    const nodeEnv = this.config.get<string>("NODE_ENV") ?? "development";

    if (url && token) {
      this.redis = new Redis({ url, token });
    } else if (nodeEnv === "development") {
      const localUrl = this.config.get<string>("REDIS_URL");
      if (!localUrl) {
        throw new Error(
          "Redis is not configured: set REDIS_URL for local development or UPSTASH_REDIS_REST_URL/UPSTASH_REDIS_REST_TOKEN for Upstash",
        );
      }
      this.redis = new LocalRedisClient(localUrl);
    } else {
      throw new Error(
        "Upstash Redis is not configured: UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must both be set",
      );
    }
  }

  getClient(): Redis {
    return this.redis as unknown as Redis;
  }

  // Used by readiness probes: proves the REST endpoint and credentials work without writing.
  async ping(): Promise<void> {
    if (this.redis instanceof LocalRedisClient) {
      await this.redis.ping();
      return;
    }
    await this.redis.get("orbitcrm:health:probe");
  }

  async setSession<T>(sessionId: string, data: T, ttlSeconds: number): Promise<void> {
    await this.redis.set(this.sessionKey(sessionId), data, { ex: ttlSeconds });
  }

  async getSession<T>(sessionId: string): Promise<T | null> {
    const value = await this.redis.get<T>(this.sessionKey(sessionId));
    return value ?? null;
  }

  async deleteSession(sessionId: string): Promise<void> {
    await this.redis.del(this.sessionKey(sessionId));
  }

  async addSessionToUserIndex(userId: string, sessionId: string): Promise<void> {
    const key = this.userSessionsKey(userId);
    await this.redis.sadd(key, sessionId);
    await this.redis.expire(key, USER_SESSION_INDEX_TTL_SECONDS);
  }

  async getUserSessions(userId: string): Promise<string[]> {
    const members = await this.redis.smembers(this.userSessionsKey(userId));
    return members ?? [];
  }

  async setUserSessions(userId: string, sessionIds: string[]): Promise<void> {
    const key = this.userSessionsKey(userId);
    await this.redis.del(key);
    const [first, ...rest] = sessionIds;
    if (first !== undefined) {
      await this.redis.sadd(key, first, ...rest);
      await this.redis.expire(key, USER_SESSION_INDEX_TTL_SECONDS);
    }
  }

  async clearUserSessions(userId: string): Promise<void> {
    await this.redis.del(this.userSessionsKey(userId));
  }

  private sessionKey(sessionId: string): string {
    return `${SESSION_KEY_PREFIX}:${sessionId}`;
  }

  private userSessionsKey(userId: string): string {
    return `${USER_SESSIONS_KEY_PREFIX}:${userId}`;
  }
}
