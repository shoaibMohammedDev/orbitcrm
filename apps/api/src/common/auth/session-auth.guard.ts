import type { IncomingMessage } from "node:http";

import {
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";

import { SessionService } from "../../modules/auth/session.service";
import type { AuthenticatedSession } from "./authenticated-session";

export interface RequestWithSession extends IncomingMessage {
  authSession?: AuthenticatedSession;
}

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(@Inject(SessionService) private readonly sessions: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithSession>();
    const session = await this.sessions.validateCookieHeader(request.headers.cookie);

    if (!session) {
      throw new UnauthorizedException("Authentication required");
    }

    request.authSession = session;
    return true;
  }
}
