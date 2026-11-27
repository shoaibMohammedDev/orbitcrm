import type { ReactNode } from "react";

export type MarketingFeature = {
  description: string;
  icon: ReactNode;
  title: string;
};

const iconClassName = "size-5";

export const marketingFeatures: MarketingFeature[] = [
  {
    title: "Customers in context",
    description:
      "Companies, contacts, leads, and deals stay connected, so every conversation starts with the full picture instead of a blank page.",
    icon: (
      <svg
        className={iconClassName}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        viewBox="0 0 24 24"
      >
        <path d="M4 20v-1a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v1" />
        <circle cx="10" cy="7" r="3" />
        <path d="M17 11h4M19 9v4" />
      </svg>
    ),
  },
  {
    title: "A pipeline you can trust",
    description:
      "Move deals through clear stages with owners, values, and next steps attached, so forecasts reflect reality rather than optimism.",
    icon: (
      <svg
        className={iconClassName}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        viewBox="0 0 24 24"
      >
        <path d="M4 6h16M6 12h12M9 18h6" />
      </svg>
    ),
  },
  {
    title: "Work that stays visible",
    description:
      "Tasks, activities, and reminders live beside the records they belong to, giving each team member a dependable daily queue.",
    icon: (
      <svg
        className={iconClassName}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        viewBox="0 0 24 24"
      >
        <path d="M9 5h6M9 5a3 3 0 0 0 6 0M9 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3" />
        <path d="m9 13 2 2 4-4" />
      </svg>
    ),
  },
  {
    title: "Access that scales",
    description:
      "Workspaces, teams, and roles keep the right people in the right records as the organisation grows beyond a single shared login.",
    icon: (
      <svg
        className={iconClassName}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        viewBox="0 0 24 24"
      >
        <path d="M12 3 4.5 6.5v6c0 4 3.2 7.3 7.5 8.5 4.3-1.2 7.5-4.5 7.5-8.5v-6L12 3Z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
  {
    title: "Reporting without spreadsheets",
    description:
      "Dashboards and reports turn day-to-day activity into trends the team can review together, without exporting to another tool.",
    icon: (
      <svg
        className={iconClassName}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        viewBox="0 0 24 24"
      >
        <path d="M4 20V4M4 20h16" />
        <path d="M8 16v-4M12 16V8M16 16v-6" />
      </svg>
    ),
  },
  {
    title: "Operational hygiene",
    description:
      "Imports, duplicate management, and audit history help teams keep customer data clean and know how it changed over time.",
    icon: (
      <svg
        className={iconClassName}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        viewBox="0 0 24 24"
      >
        <path d="M5 7h14M5 12h14M5 17h14" />
        <path d="M8 4v3M16 11v3M10 15v3" />
      </svg>
    ),
  },
];

export type MarketingStep = {
  description: string;
  title: string;
};

export const marketingSteps: MarketingStep[] = [
  {
    title: "Set up your workspace",
    description:
      "Create a workspace, invite your team, and assign roles so ownership is clear from the first day.",
  },
  {
    title: "Bring in your customers",
    description:
      "Add companies, contacts, and open deals directly or import an existing customer list.",
  },
  {
    title: "Run the week",
    description:
      "Work leads and deals through the pipeline, track activity, and keep next steps attached to every record.",
  },
  {
    title: "Review and adjust",
    description:
      "Check dashboards and reports, clean up duplicates, and refine stages as the team learns what works.",
  },
];

export type MarketingPrinciple = {
  description: string;
  title: string;
};

export const marketingPrinciples: MarketingPrinciple[] = [
  {
    title: "Clarity over cleverness",
    description:
      "Every screen should answer a practical question: what needs attention now, and who owns it?",
  },
  {
    title: "Shared source of truth",
    description:
      "Customer knowledge belongs to the workspace, not to one person's inbox or private spreadsheet.",
  },
  {
    title: "Built to operate",
    description:
      "Security, permissions, and auditability are treated as core product work, not launch-day afterthoughts.",
  },
];

export type FeatureCategory = {
  items: string[];
  status: "Available" | "In progress";
  summary: string;
  title: string;
};

export const featureCatalog: FeatureCategory[] = [
  {
    status: "Available",
    title: "Platform foundation",
    summary: "The workspace, identity, and access model everything else depends on.",
    items: [
      "Account registration and sign-in",
      "User profiles and preferences",
      "Workspaces and memberships",
      "Teams",
      "Roles and permissions",
      "Session and security controls",
    ],
  },
  {
    status: "Available",
    title: "CRM core",
    summary: "The customer records and pipeline that sales and success teams share.",
    items: [
      "Leads",
      "Companies",
      "Contacts",
      "Deals",
      "Pipelines and stages",
      "Record ownership and assignment",
    ],
  },
  {
    status: "Available",
    title: "Business operations",
    summary: "The daily work that keeps records accurate and follow-ups moving.",
    items: [
      "Activities",
      "Tasks",
      "Notifications",
      "CSV imports",
      "Outbound webhooks",
      "Custom fields",
    ],
  },
  {
    status: "Available",
    title: "Reporting and governance",
    summary: "Visibility into performance and the history behind every change.",
    items: [
      "Dashboard metrics",
      "Reports",
      "Duplicate management",
      "Audit history",
      "Workspace settings",
      "Workspace-scoped search",
    ],
  },
  {
    status: "In progress",
    title: "Production readiness",
    summary: "The engineering work required to run the product reliably for customers.",
    items: [
      "Automated testing",
      "Security review",
      "Performance budgets",
      "Deployment pipeline",
      "Monitoring and alerts",
      "Backup and recovery",
    ],
  },
];
