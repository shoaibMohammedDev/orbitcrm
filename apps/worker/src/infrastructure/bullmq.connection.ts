import { URL } from "node:url";

export interface BullMQConnection {
  db?: number;
  host: string;
  password?: string;
  port: number;
  tls?: Record<string, never>;
  username?: string;
}

/**
 * Parses a Redis URL into the connection descriptor BullMQ expects.
 *
 * @remarks The port defaults to 6379, credentials are percent-decoded, a pathname selects the
 * database, and `rediss://` enables TLS. This matters in production: Upstash and other managed
 * providers require TLS and may use a non-default username/database. The function opens no
 * socket and configures no retry/backoff policy.
 */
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
