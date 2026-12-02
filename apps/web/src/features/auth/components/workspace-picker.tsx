"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type { AuthWorkspace } from "@orbitcrm/contracts";
import { Alert, Badge } from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

type WorkspacePickerProps = {
  activeWorkspaceId: string | null;
  memberships: AuthWorkspace[];
};

export function WorkspacePicker({ activeWorkspaceId, memberships }: WorkspacePickerProps) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function selectWorkspace(workspaceId: string) {
    setPendingId(workspaceId);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/workspace`, {
        body: JSON.stringify({ workspaceId }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Workspace selection failed");
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Could not open that workspace. Please try again.");
      setPendingId(null);
    }
  }

  return (
    <div className="mt-6">
      {error ? (
        <Alert className="mb-4" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}

      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
        {memberships.map((workspace) => {
          const isActive = workspace.id === activeWorkspaceId;
          const isPending = workspace.id === pendingId;

          return (
            <li key={workspace.id}>
              <button
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-muted disabled:cursor-default disabled:hover:bg-surface"
                disabled={isActive || pendingId !== null}
                onClick={() => selectWorkspace(workspace.id)}
                type="button"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-700 text-sm font-semibold text-white">
                  {workspace.name.trim().charAt(0).toUpperCase() || "W"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-foreground">
                    {workspace.name}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {workspace.role.toLowerCase()} · {workspace.slug}
                  </span>
                </span>
                {isActive ? (
                  <Badge variant="success">Current</Badge>
                ) : (
                  <span className="text-xs font-medium text-primary">
                    {isPending ? "Opening…" : "Open"}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
