import { Redis } from "ioredis";

/*
 * Creates an ioredis client that stays disconnected until first use (lazyConnect), so building
 * the client has no startup-time network side effect. `maxRetriesPerRequest: 1` keeps failures
 * fast: a failing command is retried once before rejecting instead of entering a long retry loop.
 */
export function createRedisClient(url: string): Redis {
  return new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
  });
}
