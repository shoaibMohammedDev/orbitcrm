import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import type { AuthSession, AuthWorkspace } from "@orbitcrm/contracts";

import { API_BASE_URL } from "./api-base-url";

export interface ActiveAuthSession extends AuthSession {
  activeWorkspace: AuthWorkspace;
}

export async function getSession(): Promise<AuthSession | null> {
  const cookieStore = await cookies();

  try {
    /*
     * Session reads are server-side and must be fresh on every request, so the
     * fetch uses no-store; a 5 s timeout bounds the delay from a hung auth API.
     */
    const response = await fetch(`${API_BASE_URL}/auth/session`, {
      cache: "no-store",
      headers: { cookie: cookieStore.toString() },
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      return null;
    }

    const session: unknown = await response.json();

    if (
      typeof session !== "object" ||
      session === null ||
      !("user" in session) ||
      !("memberships" in session)
    ) {
      return null;
    }

    return session as AuthSession;
  } catch {
    return null;
  }
}

export async function requireSession(): Promise<AuthSession> {
  const session = await getSession();

  if (!session) {
    redirect("/login?error=session_expired");
  }

  return session;
}

export async function requireActiveSession(): Promise<ActiveAuthSession> {
  const session = await requireSession();
  const activeWorkspace = session.activeWorkspace;

  if (!activeWorkspace) {
    redirect("/select-workspace");
  }

  return { ...session, activeWorkspace };
}
