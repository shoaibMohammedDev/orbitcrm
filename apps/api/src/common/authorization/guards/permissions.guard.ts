import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { hasWorkspacePermission, type WorkspacePermission } from "@orbitcrm/contracts";

import { requireWorkspaceContext } from "../../tenancy/workspace-context";
import type { RequestWithSession } from "../../auth/session-auth.guard";
import { WORKSPACE_PERMISSIONS_KEY } from "../decorators/require-permissions.decorator";

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<WorkspacePermission[]>(
      WORKSPACE_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!required || required.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithSession>();
    const { role } = requireWorkspaceContext(request.authSession);

    const allowed = required.every((permission) => hasWorkspacePermission(role, permission));

    if (!allowed) {
      throw new ForbiddenException("You do not have permission to perform this action in this workspace");
    }

    return true;
  }
}