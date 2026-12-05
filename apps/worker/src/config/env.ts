export interface WorkerEnv {
  nodeEnv: string;
  redisUrl: string;
  workerConcurrency: number;
  heartbeatIntervalMs: number;
  heartbeatTtlSeconds: number;
}

const DEFAULT_REDIS_URL = "redis://localhost:6379";
const DEFAULT_WORKER_CONCURRENCY = 2;
const DEFAULT_HEARTBEAT_INTERVAL_MS = 10_000;
const DEFAULT_HEARTBEAT_TTL_SECONDS = 30;

function positiveInt(
  value: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  const parsed = Number(value ?? "");
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    return fallback;
  }
  return parsed;
}

export function loadWorkerEnv(env: NodeJS.ProcessEnv = process.env): WorkerEnv {
  const nodeEnv = env.NODE_ENV ?? "development";
  const redisUrl = env.REDIS_URL?.trim() || (nodeEnv === "production" ? "" : DEFAULT_REDIS_URL);

  if (!redisUrl) {
    throw new Error("REDIS_URL is required in production");
  }

  const heartbeatIntervalMs = positiveInt(
    env.WORKER_HEARTBEAT_INTERVAL_MS,
    DEFAULT_HEARTBEAT_INTERVAL_MS,
    1_000,
    60_000,
  );
  const heartbeatTtlSeconds = positiveInt(
    env.WORKER_HEARTBEAT_TTL_SECONDS,
    DEFAULT_HEARTBEAT_TTL_SECONDS,
    10,
    300,
  );

  return {
    nodeEnv,
    redisUrl,
    workerConcurrency: positiveInt(env.WORKER_CONCURRENCY, DEFAULT_WORKER_CONCURRENCY, 1, 20),
    heartbeatIntervalMs,
    heartbeatTtlSeconds: Math.max(heartbeatTtlSeconds, heartbeatIntervalMs / 1000 + 5),
  };
}

export function validateWorkerConfig(config: Record<string, unknown>): Record<string, unknown> {
  const nodeEnv = typeof config.NODE_ENV === "string" ? config.NODE_ENV : "development";
  const redisUrl = typeof config.REDIS_URL === "string" ? config.REDIS_URL.trim() : "";

  if (nodeEnv === "production" && !redisUrl) {
    throw new Error("REDIS_URL is required in production");
  }

  return config;
}
