import { SetMetadata } from "@nestjs/common";

export const RATE_LIMIT_KEY = "orbitcrm:ratelimit";

export interface RateLimitOptions {
  limit: number;
  duration: string;
}

/*
 * Overrides the global Upstash rate limit for a handler or controller.
 * Example: `@RateLimit(5, "1m")` allows 5 requests per minute for that route.
 */
export function RateLimit(limit: number, duration: string): MethodDecorator & ClassDecorator {
  return SetMetadata(RATE_LIMIT_KEY, { limit, duration } satisfies RateLimitOptions);
}
