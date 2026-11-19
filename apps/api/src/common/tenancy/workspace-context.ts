import {
  ForbiddenException,
  createParamDecorator,
  type ExecutionContext,
} from "@nestjs/common";
import type { AuthUser, AuthWorkspace, WorkspaceRole } from "@orbitcrm/contracts";

import type { AuthenticatedSession } from "../auth/authenticated-session";
import type { RequestWithSession } from "../auth/session-auth.guard";

export interface ActiveWorkspaceContext {
  role: WorkspaceRole;
  user: AuthUser;
  workspace: AuthWorkspace;
}

export function requireWorkspaceContext(
  session: AuthenticatedSession | undefined,
): ActiveWorkspaceContext {
  if (!session?.activeWorkspace) {
    throw new ForbiddenException("An active workspace is required for this action");
  }

  return {
    role: session.activeWorkspace.role,
    user: session.user,
    workspace: session.activeWorkspace,
  };
}

export const CurrentWorkspace = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ActiveWorkspaceContext => {
    const request = context.switchToHttp().getRequest<RequestWithSession>();
    return requireWorkspaceContext(request.authSession);
  },
);