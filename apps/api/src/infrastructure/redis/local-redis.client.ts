import { Redis as IORedis } from "ioredis";

export class LocalRedisClient {
  private readonly client: IORedis;

  constructor(url: string) {
    this.client = new IORedis(url, { lazyConnect: true, maxRetriesPerRequest: 1 });
  }

  async set(key: string, value: unknown, options?: { nx?: boolean; ex?: number }): Promise<string | null> {
    const serialized = JSON.stringify(value);
    if (options?.nx && options?.ex) {
      return this.client.set(key, serialized, "EX", options.ex, "NX");
    }
    if (options?.ex) {
      return this.client.set(key, serialized, "EX", options.ex);
    }
    if (options?.nx) {
      return this.client.set(key, serialized, "NX");
    }
    return this.client.set(key, serialized);
  }

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.client.get(key);
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return raw as unknown as T;
    }
  }

  async del(...keys: string[]): Promise<number> {
    return this.client.del(...keys);
  }

  async incr(key: string): Promise<number> {
    return this.client.incr(key);
  }

  async expire(key: string, seconds: number): Promise<number> {
    return this.client.expire(key, seconds);
  }

  async sadd(key: string, ...members: string[]): Promise<number> {
    return this.client.sadd(key, ...members);
  }

  async smembers(key: string): Promise<string[]> {
    return this.client.smembers(key);
  }

  async eval(script: string, keys: string[], args: string[]): Promise<unknown> {
    const cleaned = script.replace(/^#!lua[^\n]*\n?/, "");
    return this.client.eval(cleaned, keys.length, ...keys, ...args);
  }

  async evalsha(): Promise<unknown> {
    throw new Error("NOSCRIPT no such script");
  }

  async ping(): Promise<string> {
    return this.client.ping();
  }
}
