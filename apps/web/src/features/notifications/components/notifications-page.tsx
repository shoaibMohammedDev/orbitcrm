"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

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

import { recordHref } from "@/features/crm/lib/record-links";
import { API_BASE_URL } from "@/lib/api-base-url";
import { normalizePaginated } from "@/lib/pagination";

export function NotificationsPage() {
  const [items, setItems] = useState<NotificationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/notifications`, { credentials: "include" });
      if (!response.ok) throw new Error("load failed");
      setItems(normalizePaginated<NotificationDto>(await response.json()).items);
    } catch {
      setError("Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const unreadCount = useMemo(() => items.filter((item) => item.readAt === null).length, [items]);

  async function markRead(id: string) {
    const response = await fetch(`${API_BASE_URL}/notifications/${id}/read`, {
      credentials: "include",
      method: "PATCH",
    });

    if (response.ok) {
      const readAt = new Date().toISOString();
      setItems((current) => current.map((item) => (item.id === id ? { ...item, readAt } : item)));
      window.dispatchEvent(new Event("orbitcrm:notifications-changed"));
    } else {
      setError("Could not mark the notification as read.");
    }
  }

  function markAllRead() {
    const readAt = new Date().toISOString();
    setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? readAt })));
    window.dispatchEvent(new Event("orbitcrm:notifications-changed"));
  }

  return (
    <>
      <PageHeader
        actions={
          unreadCount > 0 ? (
            <Button onClick={markAllRead} variant="secondary">
              Mark all read
            </Button>
          ) : undefined
        }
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
          items.map((item) => {
            const href = recordHref(item.resourceType, item.resourceId);

            return (
              <Card key={item.id}>
                <CardContent className="flex items-center justify-between gap-4 p-5">
                  <div>
                    <div className="flex items-center gap-2">
                      {href ? (
                        <Link
                          className="text-sm font-semibold text-slate-900 hover:text-brand-700 hover:underline"
                          href={href}
                        >
                          {item.title}
                        </Link>
                      ) : (
                        <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                      )}
                      {item.readAt ? null : <Badge variant="brand">New</Badge>}
                    </div>
                    {item.body ? <p className="mt-1 text-sm text-slate-600">{item.body}</p> : null}
                    <p className="mt-1 text-xs text-slate-500">
                      {new Date(item.createdAt).toLocaleString()}
                    </p>
                  </div>
                  {item.readAt ? null : (
                    <Button onClick={() => void markRead(item.id)} variant="secondary">
                      Mark read
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </>
  );
}
