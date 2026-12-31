import type { WorkspaceRole } from "./auth";

// Rank is used only for relative comparisons in role-change checks; actual access comes from
// ROLE_PERMISSIONS.
export const ROLE_RANK: Record<WorkspaceRole, number> = {
  OWNER: 4,
  ADMIN: 3,
  SALES_MANAGER: 2,
  SALES_REP: 1,
  VIEWER: 0,
};

// Coarse RBAC tiers surfaced to users: Admin manages the workspace, Member edits CRM data, and
// Viewer is read-only. The five canonical roles remain the source of truth for permissions.
export type WorkspaceRoleTier = "ADMIN" | "MEMBER" | "VIEWER";

export const WORKSPACE_ROLE_TIERS: readonly WorkspaceRoleTier[] = ["ADMIN", "MEMBER", "VIEWER"];

export const ROLE_TIER: Record<WorkspaceRole, WorkspaceRoleTier> = {
  OWNER: "ADMIN",
  ADMIN: "ADMIN",
  SALES_MANAGER: "MEMBER",
  SALES_REP: "MEMBER",
  VIEWER: "VIEWER",
};

export function roleTier(role: WorkspaceRole): WorkspaceRoleTier {
  return ROLE_TIER[role] ?? "VIEWER";
}

export type RoleChangeDenial =
  "ABOVE_OWN_ROLE" | "OWNER_ONLY" | "SELF_MODIFICATION" | "PEER_OR_HIGHER" | null;

/**
 * Returns the first reason a role change is not allowed, or null when it is allowed.
 *
 * @remarks Denials are evaluated in priority order so the most specific reason wins: granting
 * OWNER is OWNER-only, then a role above the actor's own, then self-modification by a non-OWNER,
 * then changing a peer or higher. Owners are exempt from the self and peer restrictions.
 */
export function checkRoleChange(
  actor: WorkspaceRole,
  target: WorkspaceRole,
  next: WorkspaceRole | undefined,
  isSelf = false,
): RoleChangeDenial {
  if (next === "OWNER" && actor !== "OWNER") {
    return "OWNER_ONLY";
  }

  if (next && ROLE_RANK[next] > ROLE_RANK[actor]) {
    return "ABOVE_OWN_ROLE";
  }

  if (isSelf && actor !== "OWNER") {
    return "SELF_MODIFICATION";
  }

  if (ROLE_RANK[target] >= ROLE_RANK[actor] && actor !== "OWNER") {
    return "PEER_OR_HIGHER";
  }

  return null;
}

const CRM_READ_PERMISSIONS = [
  "leads:read",
  "companies:read",
  "contacts:read",
  "deals:read",
  "pipelines:read",
] as const;

const CRM_WRITE_PERMISSIONS = [
  "leads:create",
  "leads:update",
  "companies:create",
  "companies:update",
  "contacts:create",
  "contacts:update",
  "deals:create",
  "deals:update",
  "pipelines:manage",
] as const;

const OPS_READ_PERMISSIONS = ["activities:read", "tasks:read", "notifications:read"] as const;

const OPS_WRITE_PERMISSIONS = [
  "activities:create",
  "activities:update",
  "tasks:create",
  "tasks:update",
  "notifications:manage",
] as const;

const PLATFORM_READ_PERMISSIONS = [
  "audit:read",
  "reports:read",
  "duplicates:read",
  "teams:read",
  "custom_fields:read",
  "integrations:read",
  "imports:read",
] as const;

const PLATFORM_WRITE_PERMISSIONS = [
  "teams:manage",
  "roles:manage",
  "custom_fields:manage",
  "duplicates:manage",
  "integrations:manage",
  "imports:manage",
] as const;

export const WORKSPACE_PERMISSIONS = [
  "workspace:read",
  "workspace:update",
  "workspace:delete",
  "members:read",
  "members:manage",
  "invitations:create",
  "invitations:manage",
  ...CRM_READ_PERMISSIONS,
  ...CRM_WRITE_PERMISSIONS,
  ...OPS_READ_PERMISSIONS,
  ...OPS_WRITE_PERMISSIONS,
  ...PLATFORM_READ_PERMISSIONS,
  ...PLATFORM_WRITE_PERMISSIONS,
] as const;

export type WorkspacePermission = (typeof WORKSPACE_PERMISSIONS)[number];

// Access is an explicit allow-list per role, not derived from rank; VIEWER is read-only and
// workspace deletion is reserved to OWNER.
export const ROLE_PERMISSIONS: Record<WorkspaceRole, readonly WorkspacePermission[]> = {
  OWNER: [
    "workspace:read",
    "workspace:update",
    "workspace:delete",
    "members:read",
    "members:manage",
    "invitations:create",
    "invitations:manage",
    ...CRM_READ_PERMISSIONS,
    ...CRM_WRITE_PERMISSIONS,
    ...OPS_READ_PERMISSIONS,
    ...OPS_WRITE_PERMISSIONS,
    ...PLATFORM_READ_PERMISSIONS,
    ...PLATFORM_WRITE_PERMISSIONS,
  ],
  ADMIN: [
    "workspace:read",
    "workspace:update",
    "members:read",
    "members:manage",
    "invitations:create",
    "invitations:manage",
    ...CRM_READ_PERMISSIONS,
    ...CRM_WRITE_PERMISSIONS,
    ...OPS_READ_PERMISSIONS,
    ...OPS_WRITE_PERMISSIONS,
    ...PLATFORM_READ_PERMISSIONS,
    ...PLATFORM_WRITE_PERMISSIONS,
  ],
  SALES_MANAGER: [
    "workspace:read",
    "workspace:update",
    "members:read",
    "members:manage",
    "invitations:create",
    "invitations:manage",
    ...CRM_READ_PERMISSIONS,
    ...CRM_WRITE_PERMISSIONS,
    ...OPS_READ_PERMISSIONS,
    ...OPS_WRITE_PERMISSIONS,
    ...PLATFORM_READ_PERMISSIONS,
    ...PLATFORM_WRITE_PERMISSIONS,
  ],
  SALES_REP: [
    "workspace:read",
    "members:read",
    "invitations:create",
    ...CRM_READ_PERMISSIONS,
    "leads:create",
    "leads:update",
    "companies:create",
    "companies:update",
    "contacts:create",
    "contacts:update",
    "deals:create",
    "deals:update",
    ...OPS_READ_PERMISSIONS,
    ...OPS_WRITE_PERMISSIONS,
    "reports:read",
    "teams:read",
    "custom_fields:read",
  ],
  VIEWER: [
    "workspace:read",
    ...CRM_READ_PERMISSIONS,
    ...OPS_READ_PERMISSIONS,
    "reports:read",
    "teams:read",
    "custom_fields:read",
  ],
};

export function hasWorkspacePermission(
  role: WorkspaceRole,
  permission: WorkspacePermission,
): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export interface CreateWorkspaceInput {
  description?: string | undefined;
  logoUrl?: string | undefined;
  name: string;
}

export interface UpdateWorkspaceInput {
  description?: string | null | undefined;
  logoUrl?: string | null | undefined;
  name?: string | undefined;
}

export interface UpdateMemberRoleInput {
  role: WorkspaceRole;
}

export interface CreateInvitationInput {
  email: string;
  role: WorkspaceRole;
}

export interface WorkspaceDto {
  createdAt: string;
  description: string | null;
  id: string;
  logoUrl: string | null;
  memberCount: number;
  name: string;
  role: WorkspaceRole;
  slug: string;
  updatedAt: string;
}

export interface WorkspaceMemberDto {
  avatarUrl: string | null;
  email: string;
  id: string;
  joinedAt: string;
  name: string | null;
  role: WorkspaceRole;
  userId: string;
}

export interface WorkspaceInvitationDto {
  createdAt: string;
  email: string;
  expiresAt: string;
  id: string;
  invitedBy: {
    email: string;
    name: string | null;
    userId: string;
  };
  role: WorkspaceRole;
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "CANCELED";
  workspaceId: string;
  workspaceName: string;
}

export interface InvitationPreviewDto {
  email: string;
  expiresAt: string;
  role: WorkspaceRole;
  workspaceId: string;
  workspaceName: string;
}
