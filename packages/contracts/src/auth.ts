export const AUTH_ERROR_CODES = [
  "account_link_required",
  "email_already_registered",
  "google_not_configured",
  "invalid_credentials",
  "invalid_google_identity",
  "invalid_oauth_state",
  "invalid_registration",
  "link_conflict",
  "link_email_mismatch",
  "link_requires_sign_in",
  "oauth_failed",
  "password_auth_failed",
  "session_expired",
  "workspace_forbidden",
  "workspace_not_found",
] as const;

export type AuthErrorCode = (typeof AUTH_ERROR_CODES)[number];

const authErrorCodeSet = new Set<string>(AUTH_ERROR_CODES);

export function isAuthErrorCode(value: unknown): value is AuthErrorCode {
  return typeof value === "string" && authErrorCodeSet.has(value);
}

// Application roles are OWNER through VIEWER. MEMBER is retained for compatibility with
// existing database values and is translated to VIEWER at runtime. See ADR 0001.
export const WORKSPACE_ROLES = ["OWNER", "ADMIN", "SALES_MANAGER", "SALES_REP", "VIEWER"] as const;

export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export interface AuthUser {
  avatarUrl: string | null;
  email: string;
  id: string;
  name: string | null;
}

export interface AuthWorkspace {
  description: string | null;
  id: string;
  logoUrl: string | null;
  name: string;
  role: WorkspaceRole;
  slug: string;
}

export interface AuthSession {
  activeWorkspace: AuthWorkspace | null;
  expiresAt: string;
  memberships: AuthWorkspace[];
  user: AuthUser;
}

export interface PasswordAuthResponse extends AuthSession {
  redirectPath: string;
}

export interface PasswordAuthFailure {
  code: AuthErrorCode;
  message: string;
}

export interface AccountSessionDto {
  createdAt: string;
  current: boolean;
  expiresAt: string;
  id: string;
  ipAddress: string | null;
  lastUsedAt: string;
  userAgent: string | null;
}
