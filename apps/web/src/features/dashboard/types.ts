import type { LucideIcon } from "lucide-react";

export type DashboardStatTone = "brand" | "info" | "success" | "warning";

export type DashboardStat = {
  detail: string;
  icon: LucideIcon;
  label: string;
  tone?: DashboardStatTone;
  value: string;
};
