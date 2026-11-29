"use client";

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

/*
 * Despite the "Live" badge, data is fetched once on mount; there is no polling
 * or subscription. The active flag prevents a late response from setting state
 * after unmount.
 */
export function RecentActivityLive() {
  const [items, setItems] = useState<ActivityDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const result = await fetchList<ActivityDto>("/activities", {
          pageSize: 5,
          sort: "createdAt:desc",
        });
        if (active) {
          setItems(result.items.slice(0, 5));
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
    })();

    return () => {
      active = false;
    };
  }, []);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>Latest updates in this workspace</CardDescription>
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
          <ul className="divide-y divide-slate-100">
            {items.map((activity) => (
              <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0" key={activity.id}>
                <span
                  aria-hidden="true"
                  className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900">{activity.subject}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {new Date(activity.createdAt).toLocaleString()}
                  </p>
                </div>
                <Badge className="shrink-0" variant="outline">
                  {activity.type.toLowerCase()}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
