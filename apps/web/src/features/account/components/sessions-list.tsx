"use client";

import { useEffect, useState } from "react";

import type { AccountSessionDto } from "@orbitcrm/contracts";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  PageHeader,
  Skeleton,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
}

export function SessionsList() {
  const [sessions, setSessions] = useState<AccountSessionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [revokingAll, setRevokingAll] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await fetch(`${API_BASE_URL}/account/sessions`, {
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error("Could not load sessions");
        }

        const data = (await response.json()) as AccountSessionDto[];
        if (active) {
          setSessions(data);
          setLoading(false);
        }
      } catch {
        if (active) {
          setError("Could not load your sessions. Refresh the page to try again.");
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  async function revoke(id: string) {
    setRevoking(id);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/account/sessions/${id}`, {
        credentials: "include",
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Could not revoke session");
      }

      setSessions((current) => current.filter((session) => session.id !== id));
    } catch {
      setError("Could not sign out that session. Please try again.");
    } finally {
      setRevoking(null);
    }
  }

  async function revokeAllOthers() {
    setRevokingAll(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/account/sessions`, {
        credentials: "include",
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Could not revoke sessions");
      }

      setSessions((current) => current.filter((session) => session.current));
    } catch {
      setError("Could not sign out other sessions. Please try again.");
    } finally {
      setRevokingAll(false);
    }
  }

  return (
    <>
      <PageHeader
        description="Review where you are signed in and sign out other sessions."
        eyebrow="Account"
        title="Sessions"
      />

      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}

      <div className="mt-4">
        <Button disabled={loading || revokingAll} onClick={revokeAllOthers} variant="secondary">
          {revokingAll ? "Signing out…" : "Sign out all other sessions"}
        </Button>
      </div>

      <div className="mt-6 space-y-3">
        {loading ? (
          <>
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </>
        ) : sessions.length === 0 ? (
          <EmptyState description="There are no active sessions." title="No sessions" />
        ) : (
          sessions.map((session) => (
            <Card key={session.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">
                      {session.userAgent ?? "Unknown device"}
                    </p>
                    {session.current ? <Badge variant="success">This session</Badge> : null}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {session.ipAddress ?? "Unknown address"} · Started{" "}
                    {formatDate(session.createdAt)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Last used {formatDate(session.lastUsedAt)} · Expires{" "}
                    {formatDate(session.expiresAt)}
                  </p>
                </div>
                {session.current ? null : (
                  <Button
                    disabled={revoking === session.id}
                    onClick={() => revoke(session.id)}
                    variant="secondary"
                  >
                    {revoking === session.id ? "Signing out…" : "Sign out"}
                  </Button>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </>
  );
}
