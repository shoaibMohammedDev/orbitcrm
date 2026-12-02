import Link from "next/link";
import { redirect } from "next/navigation";

import { Logo } from "@/components/shared/logo";
import { WorkspacePicker } from "@/features/auth/components/workspace-picker";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function SelectWorkspacePage() {
  const session = await getSession();

  if (!session) {
    redirect("/login?error=session_expired");
  }

  if (session.memberships.length === 0) {
    redirect("/login?error=oauth_failed");
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface-muted">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link className="rounded-md" href="/">
            <Logo />
          </Link>
          <span className="truncate text-sm text-muted-foreground">{session.user.email}</span>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Choose a workspace
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Your account belongs to more than one workspace. Pick the one you want to use for this
            session. You can switch again from the workspace menu.
          </p>

          <WorkspacePicker
            activeWorkspaceId={session.activeWorkspace?.id ?? null}
            memberships={session.memberships}
          />
        </div>
      </main>
    </div>
  );
}
