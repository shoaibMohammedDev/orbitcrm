import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  cn,
} from "@orbitcrm/ui";

import { dashboardPreviewData } from "../dev-data";

export function PipelineOverview() {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>Pipeline overview</CardTitle>
            <CardDescription>Open deals grouped by stage</CardDescription>
          </div>
          <Badge variant="warning">Sample data</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {dashboardPreviewData.pipelineStages.map((stage) => (
          <div key={stage.name}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <p className="font-medium text-slate-800">
                {stage.name}
                <span className="ml-2 text-xs font-normal text-slate-500">
                  {stage.count} {stage.count === 1 ? "deal" : "deals"}
                </span>
              </p>
              <p className="font-semibold text-slate-900">{stage.value}</p>
            </div>
            <div
              aria-hidden="true"
              className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
            >
              <div
                className={cn("h-full rounded-full", stage.tone)}
                style={{ width: `${stage.width}%` }}
              />
            </div>
          </div>
        ))}
        <p className="border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">
          Illustrative values only. Pipeline totals will come from the deals API once it is
          connected.
        </p>
      </CardContent>
    </Card>
  );
}
