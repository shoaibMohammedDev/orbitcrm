"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { InvitationPreviewDto } from "@orbitcrm/contracts";
import { Alert, Badge, Button, Skeleton } from "@orbitcrm/ui";

import { AuthHeading } from "@/features/auth/components/auth-heading";
import { API_BASE_URL } from "@/lib/api-base-url";

type InvitePageProps = {
  params: Promise<{ token: string }>;
};

export function InvitePage({ params }: InvitePageProps) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [preview, setPreview] = useState<InvitationPreviewDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void resolveParams(params);
  }, [params]);

  async function resolveParams(p: Promise<{ token: string }>) {
    const { token: rawToken } = await p;
    setToken(rawToken);

    try {
      const res = await fetch(`${API_BASE_URL}/invitations/${encodeURIComponent(rawToken)}`, {
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error("Invitation is invalid or expired");
      }

      setPreview(await res.json());
    } catch {
      setError("This invitation link is invalid, expired, or has already been used.");
    } finally {
      setLoading(false);
    }
  }

  /*
   * Acceptance is a two-step flow: the invitation is accepted first, then the
   * returned workspace is selected explicitly so the session reflects the
   * joined workspace before navigation. A 401 means sign-in is required, so
   * the user is sent back to this same invite link after logging in.
   */
  async function handleAccept() {
    if (!token) return;

    setAccepting(true);
    setError(null);

    try {
      const res = await fetch(`${API_BASE_URL}/invitations/${encodeURIComponent(token)}/accept`, {
        credentials: "include",
        method: "POST",
      });

      if (res.status === 401) {
        router.push(`/login?redirect=/invite/${encodeURIComponent(token)}`);
        return;
      }

      if (!res.ok) {
        throw new Error("Could not accept invitation");
      }

      const data: { workspaceId: string; workspaceName: string } = await res.json();

      const selectRes = await fetch(`${API_BASE_URL}/auth/workspace`, {
        body: JSON.stringify({ workspaceId: data.workspaceId }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (selectRes.ok) {
        router.push("/dashboard");
        router.refresh();
      } else {
        router.push("/select-workspace");
        router.refresh();
      }
    } catch {
      setError("Could not accept this invitation. Please try again.");
      setAccepting(false);
    }
  }

  if (loading) {
    return <Skeleton className="h-48 w-full rounded-xl" />;
  }

  return (
    <>
      <AuthHeading
        description={
          preview
            ? `You have been invited to join ${preview.workspaceName} as ${preview.role.replace(/_/g, " ")}.`
            : "Check your workspace invitation details."
        }
        title="Workspace invitation"
      />

      {error ? (
        <Alert className="mt-5" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}

      {preview ? (
        <div className="mt-6 space-y-3">
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="text-sm font-medium text-foreground">{preview.workspaceName}</p>
            <p className="mt-1 text-xs text-muted-foreground">Invited email: {preview.email}</p>
            <div className="mt-2">
              <Badge variant="success">{preview.role}</Badge>
            </div>
          </div>

          <Button className="w-full" disabled={accepting} onClick={handleAccept} type="button">
            {accepting ? "Joining workspace…" : "Accept invitation"}
          </Button>

          <p className="text-center text-sm text-muted-foreground">
            Not the right account?{" "}
            <Link
              className="font-medium text-primary underline-offset-4 hover:underline"
              href="/login"
            >
              Sign in with a different email
            </Link>
          </p>
        </div>
      ) : null}
    </>
  );
}
