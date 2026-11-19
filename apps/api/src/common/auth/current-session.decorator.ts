import { createParamDecorator, type ExecutionContext } from "@nestjs/common";

import type { AuthenticatedSession } from "./authenticated-session";
import type { RequestWithSession } from "./session-auth.guard";

export const CurrentSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedSession => {
    const request = context.switchToHttp().getRequest<RequestWithSession>();
    return request.authSession as AuthenticatedSession;
  },
);
