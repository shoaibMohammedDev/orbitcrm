"use client";

import { useEffect, useState } from "react";

import type { DealStageTotal } from "@orbitcrm/contracts";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

const REFRESH_MS = 30_000;

/*
 * Polls every 30 seconds so the "Live" badge is accurate. The active flag prevents a late
 * response from setting state after unmount, and failures keep the last good totals visible.
 */
export function PipelineOverviewLive() {
  const [totals, setTotals] = useState<DealStageTotal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await fetch(`${API_BASE_URL}/deals/by-stage`, { credentials: "include" });

        if (!response.ok) {
          throw new Error("Could not load pipeline totals");
        }

        const data = (await response.json()) as DealStageTotal[];
        if (active) {
          setTotals(data);
          setError(null);
          setLoading(false);
        }
      } catch {
        if (active) {
          setError("Could not load pipeline totals. Refresh the page to try again.");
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

  const totalDeals = totals.reduce((sum, item) => sum + item.dealCount, 0);
  const maxDeals = Math.max(...totals.map((item) => item.dealCount), 1);
  const stageColors = ["bg-primary", "bg-info", "bg-success", "bg-warning"];

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>Pipeline overview</CardTitle>
            <CardDescription>Open deals grouped by stage · refreshes every 30s</CardDescription>
          </div>
          <Badge variant="success">Live</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <Skeleton className="h-32 w-full" />
        ) : error ? (
          <Alert role="alert" variant="danger">
            {error}
          </Alert>
        ) : totals.length === 0 ? (
          <p className="text-sm text-muted-foreground">No pipeline stages are configured.</p>
        ) : (
          <ul className="space-y-3.5">
            {totals.map((total, index) => {
              const share = totalDeals ? Math.round((total.dealCount / totalDeals) * 100) : 0;

              return (
                <li key={`${total.stageId}-${total.currency}`}>
                  <div className="flex items-center justify-between gap-4">
                    <span className="min-w-0 truncate text-sm text-foreground">
                      {total.stageName}
                      <span className="ml-2 text-xs text-muted-foreground">
                        {total.dealCount} {total.dealCount === 1 ? "deal" : "deals"} · {share}%
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-foreground tabular-nums">
                      {total.currency ? `${total.currency} ${total.totalAmount}` : "—"}
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-muted"
                  >
                    <div
                      className={`h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none ${stageColors[index % stageColors.length]}`}
                      style={{
                        width: `${Math.max(4, (total.dealCount / maxDeals) * 100)}%`,
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
