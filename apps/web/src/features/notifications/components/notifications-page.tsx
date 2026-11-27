"use client";

import { useCallback, useEffect, useState } from "react";

import type { NotificationDto } from "@orbitcrm/contracts";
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

export function NotificationsPage() {
  const [items, setItems] = useState<NotificationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/notifications`, { credentials: "include" });
      if (!response.ok) throw new Error("load failed");
      setItems((await response.json()) as NotificationDto[]);
    } catch {
      setError("Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function markRead(id: string) {
    const response = await fetch(`${API_BASE_URL}/notifications/${id}/read`, {
      credentials: "include",
      method: "PATCH",
    });
    if (response.ok) await load();
    else setError("Could not mark the notification as read.");
  }

  return (
    <>
      <PageHeader
        description="Updates from your workspace."
        eyebrow="Operations"
        title="Notifications"
      />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      <div className="mt-6 space-y-3">
        {loading ? (
          <Skeleton className="h-32 rounded-xl" />
        ) : items.length === 0 ? (
          <EmptyState description="You have no notifications." title="All caught up" />
        ) : (
          items.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex items-center justify-between gap-4 p-5">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                    {item.readAt ? null : <Badge variant="brand">New</Badge>}
                  </div>
                  {item.body ? <p className="mt-1 text-sm text-slate-600">{item.body}</p> : null}
                  <p className="mt-1 text-xs text-slate-500">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
                {item.readAt ? null : (
                  <Button onClick={() => markRead(item.id)} variant="secondary">
                    Mark read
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
