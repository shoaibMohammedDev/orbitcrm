export const product = {
  audience: "small and medium-sized software and technology companies",
  description:
    "A multi-tenant CRM workspace that keeps leads, companies, contacts, deals, and daily work connected, with workspace-scoped access and backend-enforced permissions.",
  name: "OrbitCRM",
} as const;

export const availableCapabilities = [
  "Email and password sign-in, plus Google OAuth",
  "Workspaces, memberships, teams, roles, and permissions",
  "Leads, companies, contacts, deals, and ordered pipeline stages",
  "Activities, tasks, and in-app notifications",
  "Dashboards, reports, audit history, and workspace-scoped search",
  "Custom fields, duplicate review, CSV imports, and outbound webhooks",
] as const;

export const inProgressCapabilities = [
  "Lead conversion workflows",
  "Automatic duplicate merging",
  "Role-management interface",
  "Scheduled background jobs",
] as const;

export const pricing = {
  factors: [
    "Number of users",
    "Number of workspaces",
    "Modules your team uses",
    "Support and onboarding requirements",
  ],
  published: false,
  statement:
    "Pricing has not been published and no plan has been offered or sold. Nothing on this site is a quote or a commitment to future pricing.",
} as const;
