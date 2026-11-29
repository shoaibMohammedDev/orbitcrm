import type { ConfigService } from "@nestjs/config";

export interface QueueConnectionOptions {
  db?: number;
  host: string;
  password?: string;
  port: number;
  tls?: Record<string, never>;
}

export function redisConnectionOptions(config: ConfigService): QueueConnectionOptions {
  const value = config.get<string>("REDIS_URL")?.trim() || "redis://localhost:6379";
  const parsed = new URL(value);
  const database = parsed.pathname.replace(/^\//, "");

  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 6379,
    ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
    ...(database ? { db: Number(database) } : {}),
    ...(parsed.protocol === "rediss:" ? { tls: {} } : {}),
  };
}
