import type { IncomingMessage, ServerResponse } from "node:http";

import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  ServiceUnavailableException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { Ratelimit } from "@upstash/ratelimit";

import { RedisService } from "../../infrastructure/redis/redis.service";
import { clientIp } from "../http/request";
import { RATE_LIMIT_KEY, type RateLimitOptions } from "../decorators/rate-limit.decorator";

interface RequestWithSession extends IncomingMessage {
  authSession?: { sessionId?: string };
}

type RateLimitResult = Awaited<ReturnType<Ratelimit["limit"]>>;

const DEFAULT_LIMIT = 100;
const DEFAULT_DURATION = "1m";

/*
 * Distributed rate limiter backed by Upstash Redis. Every request consumes the global
 * 100/min bucket for its IP (or session when authenticated). Routes with `@RateLimit(...)`
 * additionally consume a route-specific bucket, so a burst of failed logins cannot exhaust
 * the registration or recovery buckets. Fails closed: if Upstash is unreachable the request
 * is rejected with 503 rather than allowed through unlimited.
 */
@Injectable()
export class UpstashRatelimitGuard implements CanActivate {
  private readonly limiters = new Map<string, Ratelimit>();

  constructor(
    @Inject(RedisService) private readonly redis: RedisService,
    @Inject(Reflector) private readonly reflector: Reflector,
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

    return true;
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
