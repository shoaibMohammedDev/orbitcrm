import type { IncomingMessage } from "node:http";

import {
  ForbiddenException,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { SESSION_COOKIE_NAME } from "../auth/auth.constants";
import { getCookie } from "../http/cookies";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/*
 * SameSite=Lax is the primary CSRF defense. This guard adds defence in depth for
 * cookie-authenticated mutations: a browser must send an Origin matching WEB_ORIGIN.
 * Unauthenticated public endpoints remain callable by non-browser clients.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<IncomingMessage>();
    const method = request.method?.toUpperCase() ?? "GET";

    if (SAFE_METHODS.has(method)) {
      return true;
    }

    if (!getCookie(request.headers.cookie, SESSION_COOKIE_NAME)) {
      return true;
    }

    const expected = this.config.getOrThrow<string>("WEB_ORIGIN").replace(/\/+$/, "");

    if (request.headers.origin !== expected) {
      throw new ForbiddenException("Cross-site requests are not allowed");
    }

    return true;
  }
}
