import Link from "next/link";

import { buttonVariants, PageHeader } from "@orbitcrm/ui";

import { requireActiveSession } from "@/lib/session";
import { CrmKpis } from "@/features/dashboard/components/crm-kpis";
import { DashboardMetrics } from "@/features/dashboard/components/dashboard-metrics";
import { InsightCards } from "@/features/dashboard/components/insight-cards";
import { PipelineOverviewLive } from "@/features/dashboard/components/pipeline-overview-live";
import { RecentActivityLive } from "@/features/dashboard/components/recent-activity-live";

export default async function DashboardPage() {
  const session = await requireActiveSession();
  const firstName = session.user.name?.split(" ")[0] ?? session.user.email.split("@")[0];
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <>
      <p className="mb-3 text-sm text-muted-foreground">
        {today} · Welcome back, <span className="font-medium text-foreground">{firstName}</span>
      </p>
      <PageHeader
        actions={
          <>
            <Link className={buttonVariants()} href="/deals">
              New deal
            </Link>
            <Link className={buttonVariants({ variant: "secondary" })} href="/reports">
              View reports
            </Link>
          </>
        }
        description="Pipeline health, customer activity and workspace summary."
        eyebrow="Overview"
        title="Dashboard"
      />

      <CrmKpis />

      <DashboardMetrics
        membershipCount={session.memberships.length}
        role={session.activeWorkspace.role}
      />

      <InsightCards />

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <PipelineOverviewLive />
        </div>
        <RecentActivityLive />
      </div>
    </>
  );
}
