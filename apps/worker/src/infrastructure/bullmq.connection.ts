import { URL } from "node:url";

export interface BullMQConnection {
  host: string;
  password?: string;
  port: number;
}

export function parseBullMQConnection(url: string): BullMQConnection {
  const parsed = new URL(url);

  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 6379,
    ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
  };
}
