import { URL } from "node:url";

export interface BullMQConnection {
  db?: number;
  host: string;
  password?: string;
  port: number;
  tls?: Record<string, never>;
  username?: string;
}

export interface WorkerConnectionOptions extends BullMQConnection {
  connectTimeout?: number;
  enableOfflineQueue?: boolean;
  maxRetriesPerRequest?: number | null;
  retryStrategy?: (times: number) => number;
}

export function parseBullMQConnection(url: string): BullMQConnection {
  const parsed = new URL(url);
  const database = parsed.pathname.replace(/^\//, "");

  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 6379,
    ...(parsed.username ? { username: decodeURIComponent(parsed.username) } : {}),
    ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
    ...(database ? { db: Number(database) } : {}),
    ...(parsed.protocol === "rediss:" ? { tls: {} } : {}),
  };
}

function boundedRetry(times: number): number {
  return Math.min(500 * 2 ** Math.min(times, 5), 10_000);
}

export function workerConnectionOptions(url: string): WorkerConnectionOptions {
  return {
    ...parseBullMQConnection(url),
    connectTimeout: 10_000,
    enableOfflineQueue: true,
    maxRetriesPerRequest: null,
    retryStrategy: boundedRetry,
  };
}

export function clientConnectionOptions(url: string): WorkerConnectionOptions {
  return {
    ...parseBullMQConnection(url),
    connectTimeout: 5_000,
    enableOfflineQueue: true,
    maxRetriesPerRequest: 2,
    retryStrategy: boundedRetry,
  };
}

export async function closeWithTimeout(
  action: () => Promise<unknown>,
  timeoutMs = 2000,
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
  });

  try {
    await Promise.race([
      (async () => {
        await action();
      })().catch(() => undefined),
      timeout,
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
