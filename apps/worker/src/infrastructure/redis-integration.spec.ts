import { randomUUID } from "node:crypto";

import { Queue, Worker } from "bullmq";
import { Redis } from "ioredis";

import { DeliveryIdempotencyService } from "./delivery-idempotency.service";
import { WorkerHeartbeatService } from "./worker-heartbeat.service";
import type { WorkerRedisService } from "./worker-redis.service";
import { WORKER_HEARTBEAT_KEY } from "@orbitcrm/contracts";

const enabled = process.env.ORBITCRM_REDIS_INTEGRATION === "1" && Boolean(process.env.REDIS_URL);
const integration = enabled ? describe : describe.skip;

integration("real Redis worker reliability", () => {
  const url = process.env.REDIS_URL ?? "redis://localhost:6379";
  let connection: Redis;
  let service: WorkerRedisService;

  beforeEach(async () => {
    connection = new Redis(url, { maxRetriesPerRequest: 2, lazyConnect: true });
    await connection.connect();
    await connection.flushdb();
    service = { client: connection } as WorkerRedisService;
  });

  afterEach(async () => {
    await connection.quit();
  });

  it("allows one claim per attempt and records an outcome", async () => {
    const idempotency = new DeliveryIdempotencyService(service);

    expect(await idempotency.claim("delivery-1", 1)).toBe(true);
    expect(await idempotency.claim("delivery-1", 1)).toBe(false);
    expect(await idempotency.claim("delivery-1", 2)).toBe(true);
    expect(await idempotency.outcome("delivery-1")).toBeNull();

    await idempotency.saveOutcome({
      attempt: 1,
      deliveryId: "delivery-1",
      error: null,
      final: true,
      responseCode: 200,
      status: "DELIVERED",
    });

    expect(await idempotency.outcome("delivery-1")).toEqual(
      expect.objectContaining({ status: "DELIVERED" }),
    );
  });

  it("writes an expiring heartbeat and removes it on stop", async () => {
    const heartbeat = new WorkerHeartbeatService(service);

    await heartbeat.flush();

    const raw = await connection.get(WORKER_HEARTBEAT_KEY);
    expect(raw).not.toBeNull();
    const ttl = await connection.ttl(WORKER_HEARTBEAT_KEY);
    expect(ttl).toBeGreaterThan(0);

    await heartbeat.stop();
    expect(await connection.exists(WORKER_HEARTBEAT_KEY)).toBe(0);
  });

  it("recovers a stalled job with a replacement worker", async () => {
    const name = `orbitcrm-integration-${randomUUID()}`;
    const queue = new Queue(name, { connection: connectionOptions(url) });
    let processed = 0;
    let first: Worker | undefined;
    let second: Worker | undefined;

    try {
      await queue.add("job", { value: 1 }, { jobId: "stalled-1" });
      first = new Worker(name, async () => new Promise<void>(() => undefined), {
        connection: connectionOptions(url),
        stalledInterval: 500,
        lockDuration: 1000,
      });
      await waitFor(async () => (await queue.getActiveCount()) === 1, 10_000);
      await first.close(true);
      first = undefined;

      const recovered = new Promise<void>((resolve) => {
        second = new Worker(
          name,
          async () => {
            processed += 1;
            resolve();
          },
          { connection: connectionOptions(url), stalledInterval: 500, lockDuration: 1000 },
        );
      });
      await Promise.race([
        recovered,
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("stall recovery timed out")), 15_000),
        ),
      ]);
      expect(processed).toBe(1);
    } finally {
      if (first) await first.close(true);
      if (second) await second.close(true);
      await queue.close();
      await connection.flushdb();
    }
  }, 30_000);
});

function connectionOptions(url: string) {
  const parsed = new URL(url);
  const db = parsed.pathname.replace(/^\//, "");
  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 6379,
    ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
    ...(db ? { db: Number(db) } : {}),
    ...(parsed.protocol === "rediss:" ? { tls: {} } : {}),
  };
}

async function waitFor(predicate: () => Promise<boolean>, timeout: number): Promise<void> {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((done) => setTimeout(done, 100));
  }
  throw new Error("timed out waiting for Redis state");
}
