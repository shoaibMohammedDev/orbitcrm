import {
  ForbiddenException,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { hasWorkspacePermission, type WorkspacePermission } from "@orbitcrm/contracts";

import { requireWorkspaceContext } from "../../tenancy/workspace-context";
import type { RequestWithSession } from "../../auth/session-auth.guard";
import { WORKSPACE_PERMISSIONS_KEY } from "../decorators/require-permissions.decorator";
import { SKIP_WORKSPACE_PERMISSIONS_KEY } from "../decorators/skip-permissions.decorator";

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_WORKSPACE_PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Explicit opt-out for routes that are intentionally not workspace-permission gated.
    if (skip) {
      return true;
    }

    const required = this.reflector.getAllAndOverride<WorkspacePermission[]>(
      WORKSPACE_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    // A handler with no declared permission is rejected rather than allowed, so protection can
    // never be lost by omitting the decorator.
    if (!required || required.length === 0) {
      throw new ForbiddenException("No permission has been declared for this action");
    }

    const request = context.switchToHttp().getRequest<RequestWithSession>();
    const { role } = requireWorkspaceContext(request.authSession);

    // Every declared permission must hold; one denial is sufficient to reject the request.
    const allowed = required.every((permission) => hasWorkspacePermission(role, permission));

    if (!allowed) {
      throw new ForbiddenException(
        "You do not have permission to perform this action in this workspace",
      );
    }

    return true;
  }
}
