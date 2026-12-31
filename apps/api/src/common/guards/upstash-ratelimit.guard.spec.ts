import type { IncomingMessage, ServerResponse } from "node:http";

import type { ExecutionContext } from "@nestjs/common";
import { HttpException, ServiceUnavailableException } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";

import { UpstashRatelimitGuard } from "./upstash-ratelimit.guard";
import type { RateLimitOptions } from "../decorators/rate-limit.decorator";

type RateLimitResult = {
  limit: number;
  pending: Promise<unknown>;
  remaining: number;
  reset: number;
  success: boolean;
};

const defaultResult: RateLimitResult = {
  limit: 100,
  pending: Promise.resolve(),
  remaining: 100,
  reset: Date.now() + 60_000,
  success: true,
};

let limitBehavior: ((identifier: string) => RateLimitResult) | null = null;

jest.mock("@upstash/ratelimit", () => {
  const slidingWindow = jest.fn(() => ({}));
  const RatelimitMock = jest.fn().mockImplementation(() => ({
    limit: jest.fn((identifier: string) => limitBehavior?.(identifier) ?? defaultResult),
  })) as unknown as ReturnType<typeof jest.fn> & { slidingWindow: jest.Mock };
  RatelimitMock.slidingWindow = slidingWindow;
  return { Ratelimit: RatelimitMock, slidingWindow };
});

import { Ratelimit } from "@upstash/ratelimit";

type LimiterMock = { limit: jest.Mock };

const HMAC_KEY = "a-32-byte-cryptographic-secret-material!!";

function createGuard(
  options: { hmacKey?: string | undefined; nodeEnv?: string; metadata?: RateLimitOptions } = {},
) {
  const redis = { getClient: jest.fn(() => ({})) };
  const reflector = { getAllAndOverride: jest.fn(() => options.metadata) } as unknown as Reflector;
  const config = {
    get: jest.fn((key: string) => {
      if (key === "INTEGRATION_ENCRYPTION_KEY") {
        return "hmacKey" in options ? options.hmacKey : HMAC_KEY;
      }
      if (key === "NODE_ENV") {
        return options.nodeEnv ?? "test";
      }
      return undefined;
    }),
  };

  return {
    config,
    guard: new UpstashRatelimitGuard(redis as never, reflector, config as never),
    redis,
    reflector,
  };
}

function createContext(
  body: unknown,
  ip = "1.2.3.4",
): {
  context: ExecutionContext;
  request: IncomingMessage & { authSession?: { sessionId?: string } };
  responseObject: { setHeader: jest.Mock };
} {
  const headers: Record<string, string> = {};
  const responseObject = {
    end: jest.fn(),
    getHeader: jest.fn((name: string) => headers[name]),
    setHeader: jest.fn((name: string, value: string) => {
      headers[name] = value;
    }),
    statusCode: 200,
  };
  const request = {
    authSession: undefined,
    body,
    headers: { "user-agent": "jest" },
    ip,
    socket: { remoteAddress: "127.0.0.1" },
  } as unknown as IncomingMessage;

  const context = {
    getClass: jest.fn(() => class {}),
    getHandler: jest.fn(() => ({}) as never),
    switchToHttp: jest.fn(() => ({
      getRequest: jest.fn(() => request),
      getResponse: jest.fn(() => responseObject as unknown as ServerResponse),
    })),
  } as unknown as ExecutionContext;

  return { context, request, responseObject };
}

function recipientOptions(limit = 2, duration = "1h"): RateLimitOptions {
  return { limit: 3, duration: "1m", recipient: { field: "email", limit, duration } };
}

describe("UpstashRatelimitGuard", () => {
  beforeEach(() => {
    limitBehavior = null;
  });

  it("keys authenticated requests by session id instead of client IP", async () => {
    const calls: string[] = [];
    limitBehavior = (identifier) => {
      calls.push(identifier);
      return defaultResult;
    };
    const { guard } = createGuard();
    const { context, request } = createContext(undefined);
    request.authSession = { sessionId: "session-42" };

    await guard.canActivate(context);

    expect(calls).toEqual(["session:session-42"]);
  });

  it("derives domain-separated HMAC recipient identifiers without exposing the email", async () => {
    const calls: string[] = [];
    limitBehavior = (identifier) => {
      calls.push(identifier);
      return defaultResult;
    };
    const { guard } = createGuard({ metadata: recipientOptions() });
    const { context } = createContext({ email: "person@example.com" }, "1.2.3.4");

    await expect(guard.canActivate(context)).resolves.toBe(true);

    const recipientId = calls[2];
    expect(recipientId).toMatch(/^recipient:[a-f0-9]{64}$/);
    expect(recipientId).not.toContain("person@example.com");
    expect(recipientId).not.toContain("orbitcrm:email-recipient:");
    expect(calls[0]).toBe("ip:1.2.3.4");
    expect(calls[1]).toBe("ip:1.2.3.4");
  });

  it("normalizes emails before deriving the recipient identifier", async () => {
    const calls: string[] = [];
    limitBehavior = (identifier) => {
      calls.push(identifier);
      return defaultResult;
    };
    const { guard } = createGuard({ metadata: recipientOptions() });
    const first = createContext({ email: "  PERSON@Example.COM " }, "1.2.3.4");
    const second = createContext({ email: "person@example.com" }, "1.2.3.4");

    await guard.canActivate(first.context);
    await guard.canActivate(second.context);

    expect(calls[2]).toBe(calls[5]);
  });

  it("shares one recipient bucket across different IPs", async () => {
    const recipientIds: string[] = [];
    limitBehavior = (identifier) => {
      if (identifier.startsWith("recipient:")) {
        recipientIds.push(identifier);
      }
      return defaultResult;
    };
    const { guard } = createGuard({ metadata: recipientOptions() });
    const first = createContext({ email: "person@example.com" }, "10.0.0.1");
    const second = createContext({ email: "person@example.com" }, "10.0.0.2");

    await guard.canActivate(first.context);
    await guard.canActivate(second.context);

    expect(recipientIds).toHaveLength(2);
    expect(recipientIds[0]).toBe(recipientIds[1]);
  });

  it("rejects when the recipient bucket is exhausted with correct headers", async () => {
    let recipientCalls = 0;
    limitBehavior = (identifier) => {
      if (identifier.startsWith("recipient:")) {
        recipientCalls += 1;
        if (recipientCalls > 1) {
          return {
            limit: 2,
            pending: Promise.resolve(),
            remaining: 0,
            reset: Date.now() + 60_000,
            success: false,
          };
        }
      }
      return defaultResult;
    };
    const { guard } = createGuard({ metadata: recipientOptions(2) });
    const { context, responseObject } = createContext({ email: "person@example.com" }, "1.2.3.4");

    await guard.canActivate(context);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(HttpException);

    const setHeaders = responseObject.setHeader.mock.calls.map(([name]) => String(name));
    expect(setHeaders).toContain("Retry-After");
    expect(setHeaders).toContain("X-RateLimit-Limit");
    expect(setHeaders).toContain("X-RateLimit-Remaining");
    expect(setHeaders).toContain("X-RateLimit-Reset");
  });

  it("rejects when the IP route bucket is exhausted before the recipient bucket", async () => {
    let routeCalls = 0;
    limitBehavior = (identifier) => {
      if (identifier === "ip:1.2.3.4") {
        routeCalls += 1;
        if (routeCalls === 2) {
          return {
            limit: 3,
            pending: Promise.resolve(),
            remaining: 0,
            reset: Date.now() + 60_000,
            success: false,
          };
        }
      }
      return defaultResult;
    };
    const recipientCalls: string[] = [];
    const originalLimit = jest.mocked(Ratelimit).mock.results[0]?.value as LimiterMock;
    originalLimit.limit.mockImplementation((identifier: string) => {
      if (identifier.startsWith("recipient:")) {
        recipientCalls.push(identifier);
      }
      return limitBehavior?.(identifier) ?? defaultResult;
    });

    const { guard } = createGuard({ metadata: recipientOptions() });
    const { context } = createContext({ email: "person@example.com" }, "1.2.3.4");

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(HttpException);

    expect(recipientCalls).toHaveLength(0);
  });

  it("skips the recipient bucket for non-string or missing email values", async () => {
    const recipientCalls: string[] = [];
    limitBehavior = (identifier) => {
      if (identifier.startsWith("recipient:")) {
        recipientCalls.push(identifier);
      }
      return defaultResult;
    };
    const { guard } = createGuard({ metadata: recipientOptions() });

    for (const body of [{ email: 42 }, { email: "" }, {}, { email: ["a@b.c"] }]) {
      const { context } = createContext(body, "1.2.3.4");
      await expect(guard.canActivate(context)).resolves.toBe(true);
    }

    expect(recipientCalls).toHaveLength(0);
  });

  it("applies the recipient bucket uniformly for unknown accounts", async () => {
    const recipientCalls: string[] = [];
    limitBehavior = (identifier) => {
      if (identifier.startsWith("recipient:")) {
        recipientCalls.push(identifier);
      }
      return defaultResult;
    };
    const { guard } = createGuard({ metadata: recipientOptions() });
    const { context } = createContext({ email: "unknown@example.com" }, "1.2.3.4");

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(recipientCalls).toHaveLength(1);
    expect(recipientCalls[0]).toMatch(/^recipient:[a-f0-9]{64}$/);
  });

  it("lets concurrent requests consume the same recipient bucket atomically", async () => {
    let recipientCalls = 0;
    limitBehavior = (identifier) => {
      if (identifier.startsWith("recipient:")) {
        recipientCalls += 1;
        if (recipientCalls > 2) {
          return {
            limit: 2,
            pending: Promise.resolve(),
            remaining: 0,
            reset: Date.now() + 60_000,
            success: false,
          };
        }
      }
      return defaultResult;
    };
    const { guard } = createGuard({ metadata: recipientOptions(2) });
    const attempts = Array.from({ length: 3 }, (_unused, index) =>
      createContext({ email: "person@example.com" }, `10.0.0.${index}`),
    );

    const outcomes = await Promise.all(
      attempts.map(({ context }) =>
        guard
          .canActivate(context)
          .then(() => true)
          .catch((error: unknown) => (error instanceof HttpException ? false : error)),
      ),
    );

    expect(outcomes).toEqual([true, true, false]);
  });

  it("fails closed with 503 when Upstash is unreachable", async () => {
    limitBehavior = () => {
      throw new Error("upstash down");
    };
    const { guard } = createGuard({ metadata: recipientOptions() });
    const { context } = createContext({ email: "person@example.com" }, "1.2.3.4");

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it("fails closed in production when the HMAC key is missing", async () => {
    const { guard } = createGuard({
      hmacKey: undefined,
      nodeEnv: "production",
      metadata: recipientOptions(),
    });
    const { context } = createContext({ email: "person@example.com" }, "1.2.3.4");

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
  it("does not consume a recipient bucket for routes without recipient metadata", async () => {
    const recipientCalls: string[] = [];
    limitBehavior = (identifier) => {
      if (identifier.startsWith("recipient:")) {
        recipientCalls.push(identifier);
      }
      return defaultResult;
    };
    const { guard } = createGuard({ metadata: { limit: 3, duration: "1m" } });
    const { context } = createContext({ email: "person@example.com" }, "1.2.3.4");

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(recipientCalls).toHaveLength(0);
  });
});
