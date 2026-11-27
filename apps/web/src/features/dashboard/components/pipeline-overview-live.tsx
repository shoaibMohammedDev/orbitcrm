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

/*
 * Despite the "Live" badge, data is fetched once on mount; there is no polling
 * or subscription. The active flag prevents a late response from setting state
 * after unmount.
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
    return () => {
      active = false;
    };
  }, []);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>Pipeline overview</CardTitle>
            <CardDescription>Open deals grouped by stage</CardDescription>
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
          <p className="text-sm text-slate-500">No pipeline stages are configured.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {totals.map((total) => (
              <li
                className="flex items-center justify-between gap-4 py-2"
                key={`${total.stageId}-${total.currency}`}
              >
                <span className="text-sm text-slate-800">
                  {total.stageName}
                  <span className="ml-2 text-xs text-slate-500">
                    {total.dealCount} {total.dealCount === 1 ? "deal" : "deals"}
                  </span>
                </span>
                <span className="text-sm font-semibold text-slate-900">
                  {total.currency ? `${total.currency} ${total.totalAmount}` : "—"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
