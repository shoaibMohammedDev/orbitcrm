import {
  clientConnectionOptions,
  parseBullMQConnection,
  workerConnectionOptions,
} from "./bullmq.connection";

describe("BullMQ connection options", () => {
  it("parses credentials, database and TLS from a rediss URL", () => {
    expect(parseBullMQConnection("rediss://user:p%40ss@example.com:6380/2")).toEqual({
      host: "example.com",
      port: 6380,
      username: "user",
      password: "p@ss",
      db: 2,
      tls: {},
    });
  });

  it("disables per-request retries for the blocking worker connection", () => {
    const options = workerConnectionOptions("redis://:secret@localhost:6379");

    expect(options.maxRetriesPerRequest).toBeNull();
    expect(options.enableOfflineQueue).toBe(true);
    expect(options.connectTimeout).toBe(10_000);
    expect(options.password).toBe("secret");
  });

  it("bounds retries for auxiliary clients", () => {
    const options = clientConnectionOptions("redis://localhost:6379");

    expect(options.maxRetriesPerRequest).toBe(2);
    expect(options.retryStrategy?.(20)).toBeLessThanOrEqual(10_000);
  });
});
