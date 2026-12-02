export interface WorkerEnv {
  nodeEnv: string;
  redisUrl: string;
}

const DEFAULT_REDIS_URL = "redis://localhost:6379";

/*
 * REDIS_URL is trimmed and falls back to the local default only outside production. A production
 * worker without Redis must fail at startup instead of silently consuming nothing.
 */
export function loadWorkerEnv(env: NodeJS.ProcessEnv = process.env): WorkerEnv {
  const nodeEnv = env.NODE_ENV ?? "development";
  const redisUrl = env.REDIS_URL?.trim() || (nodeEnv === "production" ? "" : DEFAULT_REDIS_URL);

  if (!redisUrl) {
    throw new Error("REDIS_URL is required in production");
  }

  return { nodeEnv, redisUrl };
}

/*
 * Passed to ConfigModule so an invalid deployment fails during module initialization,
 * before any BullMQ connection is opened.
 */
export function validateWorkerConfig(config: Record<string, unknown>): Record<string, unknown> {
  const nodeEnv = typeof config.NODE_ENV === "string" ? config.NODE_ENV : "development";
  const redisUrl = typeof config.REDIS_URL === "string" ? config.REDIS_URL.trim() : "";

  if (nodeEnv === "production" && !redisUrl) {
    throw new Error("REDIS_URL is required in production");
  }

  return config;
}
