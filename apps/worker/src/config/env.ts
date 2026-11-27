export interface WorkerEnv {
  nodeEnv: string;
  redisUrl: string;
}

const DEFAULT_REDIS_URL = "redis://localhost:6379";

/*
 * REDIS_URL is trimmed and falls back to the local default when empty or whitespace-only, so
 * a blank value cannot resolve to an invalid host. NODE_ENV defaults to development when unset.
 */
export function loadWorkerEnv(): WorkerEnv {
  return {
    nodeEnv: process.env.NODE_ENV ?? "development",
    redisUrl: process.env.REDIS_URL?.trim() || DEFAULT_REDIS_URL,
  };
}
