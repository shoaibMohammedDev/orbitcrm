"use client";

import {
  Calendar,
  Mail,
  MessageSquare,
  Phone,
  SquareCheckBig,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";

import type { ActivityDto } from "@orbitcrm/contracts";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Skeleton,
} from "@orbitcrm/ui";

import { fetchList } from "@/lib/pagination";

const REFRESH_MS = 30_000;

const activityIcons: Record<string, LucideIcon> = {
  call: Phone,
  email: Mail,
  meeting: Calendar,
  note: MessageSquare,
  task: SquareCheckBig,
};

function activityIcon(type: string): LucideIcon {
  return activityIcons[type.toLowerCase()] ?? MessageSquare;
}

/*
 * Polls every 30 seconds so the "Live" badge is accurate. The active flag prevents a late
 * response from setting state after unmount, and failures keep the last good list visible.
 */
export function RecentActivityLive() {
  const [items, setItems] = useState<ActivityDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const result = await fetchList<ActivityDto>("/activities", {
          pageSize: 5,
          sort: "createdAt:desc",
        });
        if (active) {
          setItems(result.items.slice(0, 5));
          setError(null);
        }
      } catch {
        if (active) {
          setError("Could not load recent activity.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();
    const interval = setInterval(() => void load(), REFRESH_MS);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>
              Latest updates in this workspace · refreshes every 30s
            </CardDescription>
          </div>
          <Badge variant="success">Live</Badge>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-40 w-full" />
        ) : error ? (
          <Alert role="alert" variant="danger">
            {error}
          </Alert>
        ) : items.length === 0 ? (
          <EmptyState
            description="Record a call, meeting or note to see it here."
            title="No activity yet"
          />
        ) : (
          <ul className="divide-y divide-border">
            {items.map((activity) => {
              const Icon = activityIcon(activity.type);

              return (
                <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0" key={activity.id}>
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-primary">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {activity.subject}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {new Date(activity.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <Badge className="shrink-0" variant="outline">
                    {activity.type.toLowerCase()}
                  </Badge>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
