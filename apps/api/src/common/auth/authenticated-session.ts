import type { AuthUser, AuthWorkspace } from "@orbitcrm/contracts";

export interface AuthenticatedSession {
  activeWorkspace: AuthWorkspace | null;
  expiresAt: Date;
  memberships: AuthWorkspace[];
  sessionId: string;
  user: AuthUser;
}
