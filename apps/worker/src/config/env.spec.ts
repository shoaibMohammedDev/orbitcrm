import { loadWorkerEnv, validateWorkerConfig } from "./env";

describe("loadWorkerEnv", () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
  });

  it("uses conservative defaults", () => {
    process.env.REDIS_URL = "redis://localhost:6379";
    delete process.env.WORKER_CONCURRENCY;
    delete process.env.WORKER_HEARTBEAT_INTERVAL_MS;
    delete process.env.WORKER_HEARTBEAT_TTL_SECONDS;

    const env = loadWorkerEnv();

    expect(env.workerConcurrency).toBe(2);
    expect(env.heartbeatIntervalMs).toBe(10_000);
    expect(env.heartbeatTtlSeconds).toBe(30);
  });

  it("keeps the heartbeat TTL longer than the refresh interval", () => {
    process.env.REDIS_URL = "redis://localhost:6379";
    process.env.WORKER_HEARTBEAT_INTERVAL_MS = "30000";
    process.env.WORKER_HEARTBEAT_TTL_SECONDS = "10";

    const env = loadWorkerEnv();

    expect(env.heartbeatTtlSeconds).toBeGreaterThan(env.heartbeatIntervalMs / 1000);
  });

  it("ignores invalid numeric overrides", () => {
    process.env.REDIS_URL = "redis://localhost:6379";
    process.env.WORKER_CONCURRENCY = "not-a-number";

    expect(loadWorkerEnv().workerConcurrency).toBe(2);
  });

  it("requires REDIS_URL in production", () => {
    process.env.NODE_ENV = "production";
    delete process.env.REDIS_URL;

    expect(() => loadWorkerEnv()).toThrow("REDIS_URL is required in production");
    expect(() => validateWorkerConfig({ NODE_ENV: "production" })).toThrow(
      "REDIS_URL is required in production",
    );
  });
});
