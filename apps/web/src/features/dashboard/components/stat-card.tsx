import { Card, CardContent } from "@orbitcrm/ui";

import type { DashboardStat } from "../dev-data";

export function StatCard({ stat }: { stat: DashboardStat }) {
  const Icon = stat.icon;

  return (
    <Card>
      <CardContent className="p-5 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-medium text-slate-600">{stat.label}</p>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            <Icon aria-hidden="true" className="size-4" />
          </span>
        </div>
        <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
          {stat.value}
        </p>
        <p className="mt-1 text-xs leading-5 text-slate-500">{stat.detail}</p>
      </CardContent>
    </Card>
  );
}
