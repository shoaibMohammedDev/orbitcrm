"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import type { AuthWorkspace } from "@orbitcrm/contracts";
import { Button, FormField, Input, Separator, cn } from "@orbitcrm/ui";

import { useDismissable } from "@/hooks/use-dismissable";
import { API_BASE_URL } from "@/lib/api-base-url";

type WorkspaceSwitcherProps = {
  activeWorkspace: AuthWorkspace;
  collapsed?: boolean;
  memberships: AuthWorkspace[];
};

export function WorkspaceSwitcher({
  activeWorkspace,
  collapsed = false,
  memberships,
}: WorkspaceSwitcherProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [workspaceName, setWorkspaceName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  useDismissable(containerRef, open, () => setOpen(false));
  const initial = activeWorkspace.name.trim().charAt(0).toUpperCase() || "W";

  async function createWorkspace(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();

    if (!workspaceName.trim()) {
      return;
    }

    setCreating(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/workspaces`, {
        body: JSON.stringify({ name: workspaceName.trim() }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Workspace creation failed");
      }

      /*
       * The new workspace becomes active on the server. Closing the menu ends
       * the create interaction, and the dashboard push plus refresh reload the
       * session-scoped data that depends on the active workspace.
       */
      setOpen(false);
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Could not create the workspace. Please try again.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={collapsed ? `Workspace: ${activeWorkspace.name}` : undefined}
        className={cn(
          "flex items-center rounded-xl border border-border bg-surface text-left transition-colors hover:border-primary/40",
          collapsed ? "size-10 justify-center" : "w-full gap-2.5 px-2.5 py-2",
        )}
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-brand-700 text-xs font-semibold text-white">
          {initial}
        </span>
        {!collapsed ? (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs text-muted-foreground">Workspace</span>
              <span className="block truncate text-sm font-medium text-foreground">
                {activeWorkspace.name}
              </span>
            </span>
            <ChevronDown
              aria-hidden="true"
              className={cn(
                "size-4 shrink-0 text-subtle-foreground transition-transform",
                open && "rotate-180",
              )}
            />
          </>
        ) : null}
      </button>

      {open ? (
        <div
          className="absolute top-full left-0 z-50 mt-2 w-64 rounded-xl border border-border bg-surface p-1.5 shadow-lg"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
              return;
            }

            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const items = Array.from(
                event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'),
              );
              const current = items.indexOf(document.activeElement as HTMLElement);
              const offset = event.key === "ArrowDown" ? 1 : -1;
              const next = (current + offset + items.length) % items.length;
              items[next]?.focus();
            }
          }}
          role="menu"
        >
          <div className="px-3 py-2">
            <p className="text-xs font-medium text-muted-foreground">Current workspace</p>
            <p className="mt-0.5 text-sm font-semibold text-foreground">{activeWorkspace.name}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Your role: {activeWorkspace.role.toLowerCase()}
            </p>
          </div>
          <Separator className="my-1" />
          <Link
            className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-foreground hover:bg-surface-muted"
            href="/dashboard"
            onClick={() => setOpen(false)}
            role="menuitem"
          >
            Go to dashboard
          </Link>
          <Link
            className="block rounded-lg px-3 py-2 text-sm text-foreground hover:bg-surface-muted"
            href="/settings/workspace"
            onClick={() => setOpen(false)}
            role="menuitem"
          >
            Workspace settings
          </Link>
          <Link
            className="block rounded-lg px-3 py-2 text-sm text-foreground hover:bg-surface-muted"
            href="/settings/members"
            onClick={() => setOpen(false)}
            role="menuitem"
          >
            Members & invitations
          </Link>
          {memberships.length > 1 ? (
            <Link
              className="block rounded-lg px-3 py-2 text-sm text-foreground hover:bg-surface-muted"
              href="/select-workspace"
              onClick={() => setOpen(false)}
              role="menuitem"
            >
              Switch workspace
            </Link>
          ) : null}
          <Separator className="my-1" />
          <button
            aria-expanded={showCreateForm}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-foreground hover:bg-surface-muted"
            onClick={() => setShowCreateForm((value) => !value)}
            role="menuitem"
            type="button"
          >
            Create workspace
          </button>
          {showCreateForm ? (
            <form className="space-y-2 px-3 py-2" onSubmit={createWorkspace}>
              <FormField htmlFor="new-workspace-name" label="Workspace name" required>
                <Input
                  autoFocus
                  id="new-workspace-name"
                  maxLength={200}
                  onChange={(event) => setWorkspaceName(event.target.value)}
                  required
                  value={workspaceName}
                />
              </FormField>
              <div className="flex gap-2">
                <Button disabled={creating || !workspaceName.trim()} size="sm" type="submit">
                  {creating ? "Creating…" : "Create"}
                </Button>
                <Button
                  onClick={() => setShowCreateForm(false)}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : null}
          {error ? (
            <p className="px-3 py-2 text-xs leading-5 text-danger" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
