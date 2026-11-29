import Link from "next/link";

import { buttonVariants, PageHeader } from "@orbitcrm/ui";

import { requireActiveSession } from "@/lib/session";
import { DashboardMetrics } from "@/features/dashboard/components/dashboard-metrics";
import { InsightCards } from "@/features/dashboard/components/insight-cards";
import { PipelineOverviewLive } from "@/features/dashboard/components/pipeline-overview-live";
import { RecentActivityLive } from "@/features/dashboard/components/recent-activity-live";

export default async function DashboardPage() {
  const session = await requireActiveSession();

  return (
    <>
      <PageHeader
        actions={
          <>
            <Link className={buttonVariants()} href="/deals">
              New deal
            </Link>
            <Link className={buttonVariants({ variant: "secondary" })} href="/reports">
              Export
            </Link>
          </>
        }
        description="Pipeline health, customer activity and workspace summary."
        eyebrow="Overview"
        title="Dashboard"
      />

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
