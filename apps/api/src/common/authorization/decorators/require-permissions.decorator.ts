import { SetMetadata } from "@nestjs/common";
import type { WorkspacePermission } from "@orbitcrm/contracts";

export const WORKSPACE_PERMISSIONS_KEY = "workspace_permissions";

export const RequirePermissions = (...permissions: WorkspacePermission[]) =>
  SetMetadata(WORKSPACE_PERMISSIONS_KEY, permissions);
