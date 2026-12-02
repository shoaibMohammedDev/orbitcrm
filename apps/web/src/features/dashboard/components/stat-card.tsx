import { Card, CardContent, cn } from "@orbitcrm/ui";

import type { DashboardStat, DashboardStatTone } from "../types";

const toneClasses: Record<DashboardStatTone, string> = {
  brand: "bg-brand-soft text-primary",
  info: "bg-info-soft text-info",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
};

export function StatCard({ stat }: { stat: DashboardStat }) {
  const Icon = stat.icon;

  return (
    <Card className="transition-shadow duration-200 hover:shadow-card-hover motion-reduce:transition-none">
      <CardContent className="p-5 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-lg",
              toneClasses[stat.tone ?? "brand"],
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
          </span>
        </div>
        <p className="mt-3 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
          {stat.value}
        </p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{stat.detail}</p>
      </CardContent>
    </Card>
  );
}
