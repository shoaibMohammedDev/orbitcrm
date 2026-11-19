import type { WorkspaceRole } from "./auth";

export const WORKSPACE_ROLES: readonly WorkspaceRole[] = [
  "OWNER",
  "ADMIN",
  "SALES_MANAGER",
  "SALES_REP",
  "VIEWER",
] as const;

export const WORKSPACE_PERMISSIONS = [
  "workspace:read",
  "workspace:update",
  "workspace:delete",
  "members:read",
  "members:manage",
  "invitations:create",
  "invitations:manage",
] as const;

export type WorkspacePermission = (typeof WORKSPACE_PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Partial<Record<WorkspaceRole, readonly WorkspacePermission[]>> = {
  OWNER: [
    "workspace:read",
    "workspace:update",
    "workspace:delete",
    "members:read",
    "members:manage",
    "invitations:create",
    "invitations:manage",
  ],
  ADMIN: [
    "workspace:read",
    "workspace:update",
    "members:read",
    "members:manage",
    "invitations:create",
    "invitations:manage",
  ],
  SALES_MANAGER: [
    "workspace:read",
    "workspace:update",
    "members:read",
    "members:manage",
    "invitations:create",
    "invitations:manage",
  ],
  SALES_REP: ["workspace:read", "members:read", "invitations:create"],
  VIEWER: ["workspace:read"],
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
