export interface WorkerEnv {
  nodeEnv: string;
  redisUrl: string;
}

const DEFAULT_REDIS_URL = "redis://localhost:6379";

export function loadWorkerEnv(): WorkerEnv {
  return {
    nodeEnv: process.env.NODE_ENV ?? "development",
    redisUrl: process.env.REDIS_URL?.trim() || DEFAULT_REDIS_URL,
  };
}
