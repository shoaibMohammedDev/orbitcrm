"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import type { AuthSession, UpdateWorkspaceInput, WorkspaceDto } from "@orbitcrm/contracts";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  Input,
  Label,
  PageHeader,
  Textarea,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";
import { can } from "@/lib/permissions";

type WorkspaceSettingsPageProps = {
  session: AuthSession;
};

export function WorkspaceSettingsPage({ session }: WorkspaceSettingsPageProps) {
  const router = useRouter();
  const workspace = session.activeWorkspace as AuthSession["activeWorkspace"] & object;
  const canUpdate = can(workspace?.role, "workspace:update");
  const canDelete = can(workspace?.role, "workspace:delete");

  const [name, setName] = useState(workspace?.name ?? "");
  const [description, setDescription] = useState(
    (workspace as { description?: string | null } | null)?.description ?? "",
  );
  const [logoUrl, setLogoUrl] = useState(
    (workspace as { logoUrl?: string | null } | null)?.logoUrl ?? "",
  );
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [workspaceData, setWorkspaceData] = useState<WorkspaceDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    const payload: UpdateWorkspaceInput = {
      description: description.trim() || null,
      logoUrl: logoUrl.trim() || null,
      name: name.trim(),
    };

    try {
      const response = await fetch(`${API_BASE_URL}/workspaces/current`, {
        body: JSON.stringify(payload),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });

      if (!response.ok) {
        throw new Error("Update failed");
      }

      const updated: WorkspaceDto = await response.json();
      setWorkspaceData(updated);
      setSuccess("Workspace settings saved successfully.");
      router.refresh();
    } catch {
      setError("Could not update workspace settings. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`${API_BASE_URL}/workspaces/current`, {
        credentials: "include",
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Delete failed");
      }

      router.push("/select-workspace");
      router.refresh();
    } catch {
      setError("Could not delete the workspace. Please try again.");
      setDeleting(false);
    } finally {
      setConfirmDelete(false);
    }
  }

  return (
    <>
      <PageHeader
        description="Manage your workspace profile, description, and ownership lifecycle."
        eyebrow="Workspace"
        title="Workspace settings"
      />

      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}

      {success ? (
        <Alert className="mt-6" role="status" variant="success">
          {success}
        </Alert>
      ) : null}

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>General details</CardTitle>
          <CardDescription>
            This information is visible to everyone inside your workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSave}>
            <div>
              <Label htmlFor="workspace-name">Workspace name</Label>
              <Input
                disabled={!canUpdate || saving}
                id="workspace-name"
                onChange={(event) => setName(event.target.value)}
                required
                value={name}
              />
            </div>

            <div>
              <Label htmlFor="workspace-description">Description</Label>
              <Textarea
                disabled={!canUpdate || saving}
                id="workspace-description"
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                value={description}
              />
            </div>

            <div>
              <Label htmlFor="workspace-logo">Logo URL</Label>
              <Input
                disabled={!canUpdate || saving}
                id="workspace-logo"
                onChange={(event) => setLogoUrl(event.target.value)}
                placeholder="https://example.com/logo.png"
                type="url"
                value={logoUrl}
              />
            </div>

            <div className="flex justify-end">
              <Button disabled={!canUpdate || saving} type="submit">
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Workspace metadata</CardTitle>
          <CardDescription>Current workspace ID and slug information.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>
            <span className="font-medium text-foreground">Workspace ID:</span>{" "}
            <code className="rounded bg-surface-muted px-1 py-0.5 text-xs">
              {workspaceData?.id ?? workspace?.id ?? "N/A"}
            </code>
          </p>
          <p>
            <span className="font-medium text-foreground">Slug:</span>{" "}
            <code className="rounded bg-surface-muted px-1 py-0.5 text-xs">
              {workspaceData?.slug ?? workspace?.slug ?? "N/A"}
            </code>
          </p>
          <p>
            <span className="font-medium text-foreground">Your role:</span>{" "}
            {workspaceData?.role ?? workspace?.role ?? "N/A"}
          </p>
          {workspaceData ? (
            <p className="text-xs text-muted-foreground">
              Members in workspace: {workspaceData.memberCount}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {canDelete ? (
        <Card className="mt-6 border-danger/30">
          <CardHeader>
            <CardTitle>Danger zone</CardTitle>
            <CardDescription>
              Permanently delete this workspace and all of its associations.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button disabled={deleting} onClick={() => setConfirmDelete(true)} variant="danger">
              {deleting ? "Deleting…" : "Delete this workspace"}
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <ConfirmDialog
        busy={deleting}
        confirmLabel="Delete workspace"
        description="This permanently deletes the workspace, its records, memberships, and integrations. This action cannot be undone."
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleDelete()}
        open={confirmDelete}
        title="Delete this workspace?"
        variant="danger"
      />
    </>
  );
}
