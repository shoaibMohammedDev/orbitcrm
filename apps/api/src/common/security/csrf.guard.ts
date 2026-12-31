import type { IncomingMessage } from "node:http";

import {
  ForbiddenException,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";

import { SESSION_COOKIE_NAME } from "../auth/auth.constants";
import { getCookie } from "../http/cookies";
import { REQUIRE_BROWSER_ORIGIN_KEY } from "./csrf.decorator";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const SAFE_FETCH_SITES = new Set(["same-origin", "same-site", "none"]);

function headerString(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/*
 * SameSite=Lax is the primary browser-level CSRF defense. This guard adds Origin
 * validation for cookie-authenticated mutations, and an explicit browser-origin
 * requirement for public mutations that opt in via @RequireBrowserOrigin().
 * Unauthenticated public endpoints that are not opted in remain callable by
 * non-browser clients.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(Reflector) private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<IncomingMessage>();
    const method = request.method?.toUpperCase() ?? "GET";

    if (SAFE_METHODS.has(method)) {
      return true;
    }

    const expected = this.config.getOrThrow<string>("WEB_ORIGIN").replace(/\/+$/, "");
    const origin = headerString(request.headers.origin);
    const fetchSite = headerString(request.headers["sec-fetch-site"]);

    const requiresBrowserOrigin = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_BROWSER_ORIGIN_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (requiresBrowserOrigin) {
      // A cross-site navigation or form submission is always rejected. Otherwise at
      // least one browser-supplied signal must attest to a same-origin request.
      if (fetchSite === "cross-site") {
        throw new ForbiddenException("Cross-site requests are not allowed");
      }

      if (origin !== undefined && origin !== expected) {
        throw new ForbiddenException("Cross-site requests are not allowed");
      }

      if (origin === undefined && (fetchSite === undefined || !SAFE_FETCH_SITES.has(fetchSite))) {
        throw new ForbiddenException("Cross-site requests are not allowed");
      }

      return true;
    }

    if (!getCookie(request.headers.cookie, SESSION_COOKIE_NAME)) {
      return true;
    }

    if (origin !== expected) {
      throw new ForbiddenException("Cross-site requests are not allowed");
    }

    return true;
  }
}
