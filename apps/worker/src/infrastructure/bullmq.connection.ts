import { URL } from "node:url";

export interface BullMQConnection {
  host: string;
  password?: string;
  port: number;
}

/**
 * Parses a Redis URL into the connection descriptor BullMQ expects.
 *
 * @remarks The port defaults to 6379 when the URL omits it, and credentials are percent-decoded.
 * The function only maps a URL: it opens no socket and configures no TLS, database, or
 * retry/backoff policy. Queue-level retry behavior is not defined by this module.
 */
export function parseBullMQConnection(url: string): BullMQConnection {
  const parsed = new URL(url);

  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 6379,
    ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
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
