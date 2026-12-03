import { SetMetadata } from "@nestjs/common";

export const RATE_LIMIT_KEY = "orbitcrm:ratelimit";

export interface RecipientRateLimitOptions {
  field: string;
  limit: number;
  duration: string;
}

export interface RateLimitOptions {
  limit: number;
  duration: string;
  recipient?: RecipientRateLimitOptions;
}

/*
 * Overrides the global Upstash rate limit for a handler or controller.
 * Example: `@RateLimit(5, "1m")` allows 5 requests per minute for that route.
 *
 * The optional `recipient` adds an independent per-recipient bucket (keyed by a
 * domain-separated HMAC of the normalized email, never the raw value) on top of the
 * IP/session route bucket. Both must pass; either rejection returns 429.
 */
export function RateLimit(
  limit: number,
  duration: string,
  recipient?: RecipientRateLimitOptions,
): MethodDecorator & ClassDecorator {
  return SetMetadata(RATE_LIMIT_KEY, { limit, duration, recipient });
}
