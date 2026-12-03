import type { IncomingMessage, ServerResponse } from "node:http";
import { createHash, createHmac } from "node:crypto";

import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  ServiceUnavailableException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import { Ratelimit } from "@upstash/ratelimit";

import { RedisService } from "../../infrastructure/redis/redis.service";
import { clientIp } from "../http/request";
import {
  RATE_LIMIT_KEY,
  type RateLimitOptions,
  type RecipientRateLimitOptions,
} from "../decorators/rate-limit.decorator";

interface RequestWithSession extends IncomingMessage {
  authSession?: { sessionId?: string };
}

type RateLimitResult = Awaited<ReturnType<Ratelimit["limit"]>>;

const DEFAULT_LIMIT = 100;
const DEFAULT_DURATION = "1m";

// Domain separation: recipient identifiers are derived only from this message space, so an
// attacker who can observe key prefixes learns nothing about which email they correspond to.
const RECIPIENT_HMAC_DOMAIN = "orbitcrm:email-recipient:";

/*
 * Distributed rate limiter backed by Upstash Redis. Every request consumes the global
 * 100/min bucket for its IP (or session when authenticated). Routes with `@RateLimit(...)`
 * additionally consume a route-specific bucket, so a burst of failed logins cannot exhaust
 * the registration or recovery buckets. When the decorator carries `recipient` metadata, a
 * third per-recipient bucket is consumed (keyed by a domain-separated HMAC of the normalized
 * email, never the raw value), so a distributed attacker rotating IPs cannot flood one
 * mailbox. Fails closed: if Upstash is unreachable the request is rejected with 503 rather
 * than allowed through unlimited.
 */
@Injectable()
export class UpstashRatelimitGuard implements CanActivate {
  private readonly limiters = new Map<string, Ratelimit>();

  constructor(
    @Inject(RedisService) private readonly redis: RedisService,
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.getAllAndOverride<RateLimitOptions | undefined>(RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const request = context.switchToHttp().getRequest<RequestWithSession>();
    const response = context.switchToHttp().getResponse<ServerResponse>();
    const identifier = this.resolveIdentifier(request);

    const globalResult = await this.consume(
      this.getLimiter("global", DEFAULT_LIMIT, DEFAULT_DURATION),
      identifier,
    );

    if (!globalResult.success) {
      this.writeHeaders(response, globalResult);
      throw this.tooManyRequests(response, globalResult);
    }

    if (!options) {
      this.writeHeaders(response, globalResult);
      return true;
    }

    const routeKey = `${context.getClass().name}.${context.getHandler().name}`;
    const routeResult = await this.consume(
      this.getLimiter(routeKey, options.limit, options.duration),
      identifier,
    );

    this.writeHeaders(response, routeResult);

    if (!routeResult.success) {
      throw this.tooManyRequests(response, routeResult);
    }

    if (options.recipient) {
      const recipientResult = await this.consumeRecipient(request, options.recipient);

      this.writeHeaders(response, recipientResult);

      if (!recipientResult.success) {
        throw this.tooManyRequests(response, recipientResult);
      }
    }

    return true;
  }

  private async consumeRecipient(
    request: RequestWithSession,
    recipient: RecipientRateLimitOptions,
  ): Promise<RateLimitResult> {
    const body = (request as IncomingMessage & { body?: unknown }).body;
    const rawEmail =
      body && typeof body === "object"
        ? (body as Record<string, unknown>)[recipient.field]
        : undefined;

    // Guards run before validation: only string values are processed, never stringified.
    if (typeof rawEmail !== "string" || rawEmail.trim().length === 0) {
      return {
        limit: recipient.limit,
        pending: Promise.resolve(),
        remaining: recipient.limit,
        reset: Date.now(),
        success: true,
      };
    }

    const identifier = this.recipientIdentifier(rawEmail.trim().toLowerCase());
    return this.consume(
      this.getLimiter(`recipient:${recipient.field}`, recipient.limit, recipient.duration),
      identifier,
    );
  }

  private recipientIdentifier(normalizedEmail: string): string {
    const key = this.config.get<string>("INTEGRATION_ENCRYPTION_KEY");

    // Production validates the key at startup; reaching here without one is a configuration
    // error and must fail closed rather than silently degrade to an unsalted hash.
    if (!key) {
      if (this.config.get<string>("NODE_ENV") === "production") {
        throw new ServiceUnavailableException("Rate limiting is temporarily unavailable");
      }
      return `recipient:${createHash("sha256")
        .update(`${RECIPIENT_HMAC_DOMAIN}${normalizedEmail}`)
        .digest("hex")}`;
    }

    return `recipient:${createHmac("sha256", key)
      .update(`${RECIPIENT_HMAC_DOMAIN}${normalizedEmail}`)
      .digest("hex")}`;
  }

  private async consume(limiter: Ratelimit, identifier: string): Promise<RateLimitResult> {
    try {
      return await limiter.limit(identifier);
    } catch {
      // Fail closed: never bypass the limiter when Upstash is unreachable.
      throw new ServiceUnavailableException("Rate limiting is temporarily unavailable");
    }
  }

  private writeHeaders(response: ServerResponse, result: RateLimitResult): void {
    const resetSeconds = Math.max(0, Math.ceil((result.reset - Date.now()) / 1000));
    response.setHeader("X-RateLimit-Limit", String(result.limit));
    response.setHeader("X-RateLimit-Remaining", String(result.remaining));
    response.setHeader("X-RateLimit-Reset", String(resetSeconds));
  }

  private tooManyRequests(response: ServerResponse, result: RateLimitResult): HttpException {
    const resetSeconds = Math.max(0, Math.ceil((result.reset - Date.now()) / 1000));
    response.setHeader("Retry-After", String(resetSeconds));

    return new HttpException(
      { statusCode: HttpStatus.TOO_MANY_REQUESTS, message: "Too many requests" },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  private getLimiter(key: string, limit: number, duration: string): Ratelimit {
    const cacheKey = `${key}:${limit}:${duration}`;
    const existing = this.limiters.get(cacheKey);
    if (existing) {
      return existing;
    }

    const limiter = new Ratelimit({
      redis: this.redis.getClient(),
      limiter: Ratelimit.slidingWindow(
        limit,
        duration as Parameters<typeof Ratelimit.slidingWindow>[1],
      ),
      prefix: `orbitcrm:ratelimit:${key}`,
    });
    this.limiters.set(cacheKey, limiter);
    return limiter;
  }

  private resolveIdentifier(request: RequestWithSession): string {
    const sessionId = request.authSession?.sessionId;
    if (sessionId) {
      return `session:${sessionId}`;
    }
    return `ip:${clientIp(request) ?? "unknown"}`;
  }
}
