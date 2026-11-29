import { redisConnectionOptions } from "./redis-connection";

function config(values: Record<string, string>) {
  return { get: (key: string) => values[key] } as never;
}

describe("redisConnectionOptions", () => {
  it("falls back to the local Redis endpoint", () => {
    expect(redisConnectionOptions(config({}))).toEqual({ host: "localhost", port: 6379 });
  });

  it("parses credentials, database, and TLS from the configured URL", () => {
    expect(
      redisConnectionOptions(config({ REDIS_URL: "  rediss://user:p%40ss@example.com:6380/2  " })),
    ).toEqual({
      db: 2,
      host: "example.com",
      password: "p@ss",
      port: 6380,
      tls: {},
    });
  });
});
