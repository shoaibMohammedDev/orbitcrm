"use client";

import { CircleDollarSign, ListChecks, TrendingUp, Trophy, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";

import type { ReportResult } from "@orbitcrm/contracts";
import { Alert, Skeleton } from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

import type { DashboardStat, DashboardStatTone } from "../types";
import { StatCard } from "./stat-card";

type Kpi = {
  detail: string;
  icon: LucideIcon;
  label: string;
  tone: DashboardStatTone;
  value: string;
};

function rowsById(results: Record<string, ReportResult>): Kpi[] {
  const deals = results.deals?.rows ?? [];
  const leads = results.leads?.rows ?? [];
  const tasks = results.tasks?.rows ?? [];

  const dealValue = (id: string) => deals.find((row) => row.label === id)?.value;
  const leadValue = (id: string) => leads.find((row) => row.label === id)?.value;
  const taskValue = (id: string) => tasks.find((row) => row.label === id)?.value;

  const openValues = deals
    .filter((row) => row.label.startsWith("Open value"))
    .map((row) => `${row.label.replace("Open value ", "")} ${row.value}`)
    .join(" · ");

  const totalTasks = Number(taskValue("Total tasks") ?? 0);
  const completedTasks = Number(taskValue("Completed") ?? 0);

  return [
    {
      detail: openValues || "No open deal value recorded",
      icon: CircleDollarSign,
      label: "Open pipeline",
      tone: "brand",
      value: dealValue("Open deals") ?? "0",
    },
    {
      detail: `${leadValue("Qualified") ?? "0"} qualified of ${leadValue("Total leads") ?? "0"} leads`,
      icon: TrendingUp,
      label: "Lead conversion",
      tone: "info",
      value: leadValue("Conversion rate") ?? "0%",
    },
    {
      detail: `${completedTasks} of ${totalTasks} tasks completed`,
      icon: ListChecks,
      label: "Tasks completed",
      tone: "success",
      value: String(totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0) + "%",
    },
    {
      detail: "Deals marked won in this workspace",
      icon: Trophy,
      label: "Won deals",
      tone: "warning",
      value: dealValue("Won deals") ?? "0",
    },
  ];
}

export function CrmKpis() {
  const [kpis, setKpis] = useState<DashboardStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const reports = ["deals", "leads", "tasks"] as const;
        const entries = await Promise.all(
          reports.map(async (report) => {
            const response = await fetch(`${API_BASE_URL}/reports/${report}`, {
              credentials: "include",
            });
            if (!response.ok) {
              throw new Error("report failed");
            }
            return [report, (await response.json()) as ReportResult] as const;
          }),
        );

        if (active) {
          setKpis(rowsById(Object.fromEntries(entries)));
          setLoading(false);
        }
      } catch {
        if (active) {
          setError("Could not load CRM KPIs.");
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton className="h-32 rounded-2xl" key={index} />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Alert className="mt-6" role="alert" variant="danger">
        {error}
      </Alert>
    );
  }

  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {kpis.map((kpi) => (
        <StatCard key={kpi.label} stat={kpi} />
      ))}
    </div>
  );
}
