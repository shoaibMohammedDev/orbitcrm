import { WORKSPACE_ROLES, type WorkspaceRole } from "@orbitcrm/contracts";
import type { WorkspaceRole as PrismaWorkspaceRole } from "@orbitcrm/database";

// Legacy MEMBER rows are treated as VIEWER, the least privileged application role. The database
// enum value is retained for compatibility; the data conversion already ran. See ADR 0001 in
// docs/10-decisions.
const LEGACY_ROLE_MAP: Partial<Record<PrismaWorkspaceRole, WorkspaceRole>> = {
  MEMBER: "VIEWER",
};

/**
 * Translates a database role into its application role.
 *
 * @remarks This is the runtime half of the legacy_member_roles migration: canonical roles pass
 * through, the legacy MEMBER role is mapped to VIEWER, and any other value is rejected rather
 * than defaulted, so an unrecognised database role cannot silently gain access. See ADR 0001 in
 * docs/10-decisions.
 * @throws Error when the database role is neither canonical nor a known legacy value.
 */
export function toApplicationRole(role: PrismaWorkspaceRole): WorkspaceRole {
  const canonical = WORKSPACE_ROLES.find((candidate) => candidate === role);

  if (canonical) {
    return canonical;
  }

  const mapped = LEGACY_ROLE_MAP[role];

  if (mapped) {
    return mapped;
  }

  throw new Error(`Unsupported workspace role: ${role}`);
}
