import {
  hasWorkspacePermission,
  type WorkspacePermission,
  type WorkspaceRole,
} from "@orbitcrm/contracts";

/**
 * Single source of truth for UI capability checks.
 *
 * @remarks Mirrors the API permission matrix; used only to hide controls. The API remains the
 * authoritative authorization boundary.
 */
export function can(
  role: WorkspaceRole | null | undefined,
  permission: WorkspacePermission,
): boolean {
  return role ? hasWorkspacePermission(role, permission) : false;
}
