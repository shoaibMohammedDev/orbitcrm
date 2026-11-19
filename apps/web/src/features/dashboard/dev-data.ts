import {
  Building2,
  ChartColumn,
  Handshake,
  Users,
  type LucideIcon,
} from "lucide-react";

export type DashboardStat = {
  detail: string;
  icon: LucideIcon;
  label: string;
  value: string;
};

export type PipelineStage = {
  count: number;
  name: string;
  tone: string;
  value: string;
  width: number;
};

export type ActivityItem = {
  meta: string;
  title: string;
  type: "Call" | "Contact" | "Deal" | "Task";
};

type DashboardPreviewData = {
  activities: ActivityItem[];
  pipelineStages: PipelineStage[];
  stats: DashboardStat[];
};

export const dashboardPreviewData: DashboardPreviewData = {
  stats: [
    {
      detail: "18 open deals in the sample workspace",
      icon: Handshake,
      label: "Open pipeline",
      value: "$1.24M",
    },
    {
      detail: "12 created in the last 30 days",
      icon: Users,
      label: "New leads",
      value: "12",
    },
    {
      detail: "6 with active conversations",
      icon: Building2,
      label: "Active companies",
      value: "24",
    },
    {
      detail: "Based on 9 closed sample deals",
      icon: ChartColumn,
      label: "Win rate",
      value: "38%",
    },
  ],
  pipelineStages: [
    {
      count: 6,
      name: "Qualification",
      tone: "bg-brand-300",
      value: "$210k",
      width: 55,
    },
    {
      count: 4,
      name: "Discovery",
      tone: "bg-brand-400",
      value: "$320k",
      width: 70,
    },
    {
      count: 3,
      name: "Proposal",
      tone: "bg-brand-500",
      value: "$280k",
      width: 62,
    },
    {
      count: 3,
      name: "Negotiation",
      tone: "bg-brand-600",
      value: "$310k",
      width: 68,
    },
    {
      count: 2,
      name: "Closing",
      tone: "bg-brand-700",
      value: "$120k",
      width: 34,
    },
  ],
  activities: [
    {
      meta: "Northwind Labs · 2 hours ago",
      title: "Discovery call completed",
      type: "Call",
    },
    {
      meta: "Acme Robotics · Yesterday",
      title: "Proposal sent for review",
      type: "Deal",
    },
    {
      meta: "Brightline Studio · Yesterday",
      title: "New contact added",
      type: "Contact",
    },
    {
      meta: "Harbor Analytics · 2 days ago",
      title: "Task assigned to account owner",
      type: "Task",
    },
    {
      meta: "Summit Systems · 3 days ago",
      title: "Deal moved to negotiation",
      type: "Deal",
    },
  ],
};
