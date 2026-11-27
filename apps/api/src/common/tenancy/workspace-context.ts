import { ForbiddenException, createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { AuthUser, AuthWorkspace, WorkspaceRole } from "@orbitcrm/contracts";

import type { AuthenticatedSession } from "../auth/authenticated-session";
import type { RequestWithSession } from "../auth/session-auth.guard";

export interface ActiveWorkspaceContext {
  role: WorkspaceRole;
  user: AuthUser;
  workspace: AuthWorkspace;
}

/**
 * Resolves the workspace scope for the current request from the authenticated session.
 *
 * @remarks The workspace is never read from request parameters, so a caller cannot change tenant
 * scope through a route or body value. An absent active workspace is forbidden rather than
 * defaulted; this is the entry point of the defense-in-depth model. See ADR 0002 in
 * docs/10-decisions.
 * @throws ForbiddenException when the session has no active workspace.
 */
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
