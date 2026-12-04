import type { IncomingMessage, ServerResponse } from "node:http";

import {
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";

import { clearCookie } from "../http/cookies";
import { SessionService } from "../../modules/auth/session.service";
import { SESSION_COOKIE_NAME } from "./auth.constants";
import type { AuthenticatedSession } from "./authenticated-session";
import { IS_PUBLIC_KEY } from "./public.decorator";

export interface RequestWithSession extends IncomingMessage {
  authSession?: AuthenticatedSession;
}

/*
 * This guard is registered globally in AppModule, so most controllers rely on it without an
 * explicit @UseGuards. Only handlers marked @Public bypass session validation.
 */
@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(Reflector) private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithSession>();
    const session = await this.sessions.validateCookieHeader(request.headers.cookie);

    if (!session || session.user.emailVerifiedAt === null) {
      // The cookie may outlive the server-side session (absolute vs idle expiry), or belong to an
      // account that has not verified its email. Clear it so the browser cannot replay it.
      const response = context.switchToHttp().getResponse<ServerResponse>();
      response.setHeader(
        "Set-Cookie",
        clearCookie(
          SESSION_COOKIE_NAME,
          "/",
          process.env.NODE_ENV === "production",
          process.env.COOKIE_DOMAIN,
        ),
      );
      throw new UnauthorizedException("Authentication required");
    }

    request.authSession = session;
    return true;
  }
}
