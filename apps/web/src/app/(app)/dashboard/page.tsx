import { Alert, Button, PageHeader } from "@orbitcrm/ui";

import { PipelineOverview } from "@/features/dashboard/components/pipeline-overview";
import { RecentActivity } from "@/features/dashboard/components/recent-activity";
import { StatCard } from "@/features/dashboard/components/stat-card";
import { dashboardPreviewData } from "@/features/dashboard/dev-data";

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        actions={
          <>
            <Button disabled title="Deal creation is not connected yet">
              New deal
            </Button>
            <Button
              disabled
              title="Reporting exports are not connected yet"
              variant="secondary"
            >
              Export
            </Button>
          </>
        }
        description="A preview of how pipeline health and customer activity will come together for the workspace."
        eyebrow="Overview"
        title="Dashboard"
      />

      <Alert className="mt-6" title="Sample data preview" variant="warning">
        Every figure, company, and activity on this page is sample data from{" "}
        <code className="rounded bg-amber-100 px-1 py-0.5 text-[11px]">
          features/dashboard/dev-data.ts
        </code>
        . Your authenticated session and workspace are live, but CRM records are not
        connected yet.
      </Alert>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {dashboardPreviewData.stats.map((stat) => (
          <StatCard key={stat.label} stat={stat} />
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <PipelineOverview />
        </div>
        <RecentActivity />
      </div>
    </>
  );
}
