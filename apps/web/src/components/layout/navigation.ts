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
  SquareCheck,
  SquareKanban,
  Upload,
  UserCog,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import type { BreadcrumbItem } from "@orbitcrm/ui";

export type AppNavItem = {
  available?: boolean;
  href: string;
  icon: LucideIcon;
  label: string;
};

export type AppNavGroup = {
  items: AppNavItem[];
  label: string;
};

export const appNavGroups: AppNavGroup[] = [
  {
    label: "Overview",
    items: [
      {
        available: true,
        href: "/dashboard",
        icon: LayoutDashboard,
        label: "Dashboard",
      },
    ],
  },
  {
    label: "CRM",
    items: [
      { href: "/leads", icon: Users, label: "Leads" },
      { href: "/companies", icon: Building2, label: "Companies" },
      { href: "/contacts", icon: CircleUser, label: "Contacts" },
      { href: "/deals", icon: Handshake, label: "Deals" },
      { href: "/pipeline", icon: SquareKanban, label: "Pipeline" },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/activities", icon: CalendarDays, label: "Activities" },
      { href: "/tasks", icon: SquareCheck, label: "Tasks" },
      { href: "/notifications", icon: Bell, label: "Notifications" },
      { href: "/imports", icon: Upload, label: "Imports" },
      { href: "/integrations", icon: Plug, label: "Integrations" },
    ],
  },
  {
    label: "Reporting",
    items: [
      { href: "/reports", icon: ChartColumn, label: "Reports" },
      { href: "/duplicates", icon: Copy, label: "Duplicates" },
      { href: "/audit-log", icon: History, label: "Audit history" },
    ],
  },
  {
    label: "Workspace",
    items: [
      { href: "/settings/workspace", icon: Settings, label: "Workspace settings" },
      { href: "/settings/members", icon: UsersRound, label: "Members" },
      { href: "/settings/teams", icon: Users, label: "Teams" },
      { href: "/settings/roles", icon: ShieldCheck, label: "Roles & permissions" },
      { href: "/settings/custom-fields", icon: SlidersHorizontal, label: "Custom fields" },
      { href: "/settings/pipeline", icon: GitBranch, label: "Pipeline settings" },
    ],
  },
  {
    label: "Account",
    items: [
      { href: "/settings/profile", icon: CircleUser, label: "Profile" },
      { href: "/settings/preferences", icon: UserCog, label: "Preferences" },
      { href: "/settings/security", icon: KeyRound, label: "Security" },
      { href: "/settings/notifications", icon: BellRing, label: "Notifications" },
      { href: "/settings/sessions", icon: MonitorSmartphone, label: "Sessions" },
    ],
  },
];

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
