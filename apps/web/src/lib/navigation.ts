import {
  Bell,
  BellRing,
  Building2,
  CalendarDays,
  ChartColumn,
  CircleUser,
  Copy,
  GitBranch,
  Handshake,
  History,
  KeyRound,
  LayoutDashboard,
  MonitorSmartphone,
  Plug,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  SquareCheck,
  SquareKanban,
  Upload,
  UserCog,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import {
  ROLE_RANK,
  hasWorkspacePermission,
  type WorkspacePermission,
  type WorkspaceRole,
} from "@orbitcrm/contracts";
import type { BreadcrumbItem } from "@orbitcrm/ui";

export type NavItem = {
  available?: boolean;
  href: string;
  icon: LucideIcon;
  label: string;
  minRole?: WorkspaceRole;
  requiredPermission?: WorkspacePermission;
};

export type NavGroup = {
  items: NavItem[];
  label: string;
};

export const appNavGroups: NavGroup[] = [
  {
    label: "Overview",
    items: [
      {
        available: true,
        href: "/dashboard",
        icon: LayoutDashboard,
        label: "Dashboard",
      },
      {
        available: true,
        href: "/copilot",
        icon: Sparkles,
        label: "AI Copilot",
        requiredPermission: "workspace:read",
      },
    ],
  },
  {
    label: "CRM",
    items: [
      {
        available: true,
        href: "/leads",
        icon: Users,
        label: "Leads",
        requiredPermission: "leads:read",
      },
      {
        available: true,
        href: "/companies",
        icon: Building2,
        label: "Companies",
        requiredPermission: "companies:read",
      },
      {
        available: true,
        href: "/contacts",
        icon: CircleUser,
        label: "Contacts",
        requiredPermission: "contacts:read",
      },
      {
        available: true,
        href: "/deals",
        icon: Handshake,
        label: "Deals",
        requiredPermission: "deals:read",
      },
      {
        available: true,
        href: "/pipeline",
        icon: SquareKanban,
        label: "Pipeline",
        requiredPermission: "pipelines:read",
      },
    ],
  },
  {
    label: "Operations",
    items: [
      {
        available: true,
        href: "/activities",
        icon: CalendarDays,
        label: "Activities",
        requiredPermission: "activities:read",
      },
      {
        available: true,
        href: "/tasks",
        icon: SquareCheck,
        label: "Tasks",
        requiredPermission: "tasks:read",
      },
      {
        available: true,
        href: "/notifications",
        icon: Bell,
        label: "Notifications",
        requiredPermission: "notifications:read",
      },
      {
        available: true,
        href: "/imports",
        icon: Upload,
        label: "Imports",
        requiredPermission: "imports:read",
      },
      {
        available: true,
        href: "/integrations",
        icon: Plug,
        label: "Integrations",
        requiredPermission: "integrations:read",
      },
    ],
  },
  {
    label: "Reporting",
    items: [
      {
        available: true,
        href: "/reports",
        icon: ChartColumn,
        label: "Reports",
        requiredPermission: "reports:read",
      },
      {
        available: true,
        href: "/duplicates",
        icon: Copy,
        label: "Duplicates",
        requiredPermission: "duplicates:read",
      },
      {
        available: true,
        href: "/audit-log",
        icon: History,
        label: "Audit history",
        requiredPermission: "audit:read",
      },
    ],
  },
  {
    label: "Workspace",
    items: [
      {
        available: true,
        href: "/settings/workspace",
        icon: Settings,
        label: "Workspace settings",
        requiredPermission: "workspace:update",
      },
      {
        available: true,
        href: "/settings/members",
        icon: UsersRound,
        label: "Members",
        requiredPermission: "members:manage",
      },
      {
        available: true,
        href: "/settings/teams",
        icon: Users,
        label: "Teams",
        requiredPermission: "teams:manage",
      },
      {
        available: true,
        href: "/settings/roles",
        icon: ShieldCheck,
        label: "Roles & permissions",
        requiredPermission: "roles:manage",
      },
      {
        available: true,
        href: "/settings/custom-fields",
        icon: SlidersHorizontal,
        label: "Custom fields",
        requiredPermission: "custom_fields:manage",
      },
      {
        available: true,
        href: "/settings/pipeline",
        icon: GitBranch,
        label: "Pipeline settings",
        requiredPermission: "pipelines:manage",
      },
    ],
  },
  {
    label: "Account",
    items: [
      {
        available: true,
        href: "/account/profile",
        icon: CircleUser,
        label: "Profile",
      },
      {
        available: true,
        href: "/account/preferences",
        icon: UserCog,
        label: "Preferences",
      },
      {
        available: true,
        href: "/account/security",
        icon: KeyRound,
        label: "Security",
      },
      {
        available: true,
        href: "/account/notifications",
        icon: BellRing,
        label: "Notifications",
      },
      {
        available: true,
        href: "/account/sessions",
        icon: MonitorSmartphone,
        label: "Sessions",
      },
    ],
  },
];

export function filterNavigationByRole(role: WorkspaceRole | null | undefined): NavGroup[] {
  if (!role) {
    return [];
  }

  return appNavGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.minRole && ROLE_RANK[role] < ROLE_RANK[item.minRole]) {
          return false;
        }

        if (item.requiredPermission && !hasWorkspacePermission(role, item.requiredPermission)) {
          return false;
        }

        return true;
      }),
    }))
    .filter((group) => group.items.length > 0);
}

export const routeLabels: Record<string, string> = Object.fromEntries(
  appNavGroups.flatMap((group) => group.items.map((item) => [item.href, item.label])),
);

export function buildBreadcrumbs(pathname: string): BreadcrumbItem[] {
  if (pathname === "/dashboard") {
    return [{ label: "Dashboard" }];
  }

  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) {
    return [{ label: "Dashboard", href: "/dashboard" }];
  }

  const rootPath = `/${segments[0]}`;

  if (segments[0] === "account") {
    return [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/account/profile", label: "Account" },
      { label: routeLabels[pathname] ?? "Account" },
    ];
  }

  if (segments[0] === "settings") {
    const crumbs: BreadcrumbItem[] = [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/settings/workspace", label: "Settings" },
    ];
    const exactLabel = routeLabels[pathname];
    if (exactLabel) {
      crumbs.push({ label: exactLabel });
    }
    return crumbs;
  }

  const crumbs: BreadcrumbItem[] = [
    { href: "/dashboard", label: "Dashboard" },
    { href: rootPath, label: routeLabels[rootPath] ?? "Workspace" },
  ];

  if (segments.length > 1) {
    crumbs.push({ label: routeLabels[pathname] ?? "Details" });
  }

  return crumbs;
}
