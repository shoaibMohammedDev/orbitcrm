import type { IncomingMessage } from "node:http";

import {
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";

import { SessionService } from "../../modules/auth/session.service";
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

    if (!session) {
      throw new UnauthorizedException("Authentication required");
    }

    request.authSession = session;
    return true;
  }
}
