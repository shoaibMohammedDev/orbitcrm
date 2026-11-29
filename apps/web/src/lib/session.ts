import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import type { AuthSession, AuthWorkspace } from "@orbitcrm/contracts";

import { serverApiUrl } from "./api-base-url";

export interface ActiveAuthSession extends AuthSession {
  activeWorkspace: AuthWorkspace;
}

export async function getSession(): Promise<AuthSession | null> {
  const cookieStore = await cookies();

  try {
    /*
     * Session reads are server-side and must be fresh on every request, so the
     * fetch uses no-store; a 15 s timeout covers a cold API start.
     */
    const response = await fetch(serverApiUrl("/auth/session"), {
      cache: "no-store",
      headers: { cookie: cookieStore.toString() },
      signal: AbortSignal.timeout(15_000),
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
    const cookieStore = await cookies();
    redirect(cookieStore.has("orbitcrm_session") ? "/login?error=session_expired" : "/login");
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
