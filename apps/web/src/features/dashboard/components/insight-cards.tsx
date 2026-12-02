"use client";

import Link from "next/link";
import { Activity, AlertTriangle, CircleDollarSign, UserRoundSearch } from "lucide-react";
import { useEffect, useState } from "react";

import type { ActivityDto, DealDto, LeadDto, ReportResult } from "@orbitcrm/contracts";
import {
  Alert,
  Badge,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  cn,
  Skeleton,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";
import { fetchList } from "@/lib/pagination";

type Tone = "warning" | "info" | "success";

type Insight = {
  cta: string;
  detail: string;
  href: string;
  icon: typeof Activity;
  title: string;
  tone: Tone;
  value: string;
};

const toneStyles: Record<
  Tone,
  { badge: "warning" | "info" | "success"; border: string; icon: string }
> = {
  warning: {
    badge: "warning",
    border: "border-l-warning",
    icon: "bg-warning-soft text-warning",
  },
  info: { badge: "info", border: "border-l-info", icon: "bg-info-soft text-info" },
  success: {
    badge: "success",
    border: "border-l-success",
    icon: "bg-success-soft text-success",
  },
};

async function loadReport(id: string): Promise<ReportResult | null> {
  const response = await fetch(`${API_BASE_URL}/reports/${id}`, { credentials: "include" });
  return response.ok ? ((await response.json()) as ReportResult) : null;
}

export function InsightCards() {
  const [insights, setInsights] = useState<Insight[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
        const [deals, leads, activities, dealsReport, pipelineReport, activitiesReport] =
          await Promise.all([
            fetchList<DealDto>("/deals", {
              pageSize: 100,
              sort: "updatedAt:desc",
              status: "OPEN",
            }),
            fetchList<LeadDto>("/leads", { pageSize: 100, status: "NEW" }),
            fetchList<ActivityDto>("/activities", {
              pageSize: 5,
              sort: "createdAt:desc",
            }),
            loadReport("deals"),
            loadReport("pipeline"),
            loadReport("activities"),
          ]);

        if (!active) {
          return;
        }

        const stalled = deals.items.filter(
          (deal) => deal.status === "OPEN" && new Date(deal.updatedAt).getTime() < fourteenDaysAgo,
        ).length;
        const notContacted = leads.items.filter((lead) => lead.status === "NEW").length;
        const stageRows = (pipelineReport?.rows ?? []).filter((row) => /^\d+$/.test(row.value));
        const pipelineDeals = stageRows.reduce((sum, row) => sum + Number(row.value), 0);
        const openValue = dealsReport?.rows.find((row) => row.label.startsWith("Open value"));
        const latest = activities.items[0];
        const totalActivities =
          activitiesReport?.rows.find((row) => row.label === "Total activities")?.value ?? null;

        setInsights([
          {
            cta: "Review deals",
            detail: "Open deals with no update in over 14 days",
            href: "/deals?status=OPEN",
            icon: AlertTriangle,
            title: "Stalled deals",
            tone: "warning",
            value: String(stalled),
          },
          {
            cta: "Follow up",
            detail: "New leads that still need a first touch",
            href: "/leads?status=NEW",
            icon: UserRoundSearch,
            title: "Leads not contacted",
            tone: "warning",
            value: String(notContacted),
          },
          {
            cta: "View pipeline",
            detail: openValue
              ? `${openValue.label}: ${openValue.value}`
              : "Across all pipeline stages",
            href: "/pipeline",
            icon: CircleDollarSign,
            title: "Pipeline totals",
            tone: "info",
            value: String(pipelineDeals),
          },
          {
            cta: "See activity",
            detail: latest
              ? `${latest.subject} · ${new Date(latest.createdAt).toLocaleDateString()}`
              : "No activity recorded yet",
            href: "/activities",
            icon: Activity,
            title: totalActivities
              ? `Recent activity · ${totalActivities} total`
              : "Recent activity",
            tone: "success",
            value: latest ? latest.type.toLowerCase() : "—",
          },
        ]);
        setError(false);
      } catch {
        if (active) {
          setError(true);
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
    <section aria-labelledby="insights-heading" className="mt-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold text-foreground" id="insights-heading">
          Insights
        </h2>
        <Badge variant="brand">Rules-based</Badge>
      </div>

      {loading ? (
        <div aria-busy="true" className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((key) => (
            <Skeleton className="h-36 rounded-2xl" key={key} />
          ))}
        </div>
      ) : error ? (
        <Alert className="mt-3" role="alert" variant="danger">
          Could not load insights. Refresh the page to try again.
        </Alert>
      ) : (
        <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {insights.map((insight) => {
            const Icon = insight.icon;
            const styles = toneStyles[insight.tone];

            return (
              <Card
                className={cn(
                  "flex flex-col border-l-4 transition-shadow duration-200 hover:shadow-card-hover motion-reduce:transition-none",
                  styles.border,
                )}
                key={insight.title}
              >
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-sm">{insight.title}</CardTitle>
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg",
                        styles.icon,
                      )}
                    >
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                  </div>
                  <p className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
                    {insight.value}
                  </p>
                  <CardDescription>{insight.detail}</CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <Badge variant={styles.badge}>Rule</Badge>
                  <Link
                    className={`${buttonVariants({ size: "sm", variant: "link" })} mt-2 px-0`}
                    href={insight.href}
                  >
                    {insight.cta}
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
