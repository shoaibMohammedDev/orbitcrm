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
      { available: true, href: "/leads", icon: Users, label: "Leads" },
      { available: true, href: "/companies", icon: Building2, label: "Companies" },
      { available: true, href: "/contacts", icon: CircleUser, label: "Contacts" },
      { available: true, href: "/deals", icon: Handshake, label: "Deals" },
      { available: true, href: "/pipeline", icon: SquareKanban, label: "Pipeline" },
    ],
  },
  {
    label: "Operations",
    items: [
      { available: true, href: "/activities", icon: CalendarDays, label: "Activities" },
      { available: true, href: "/tasks", icon: SquareCheck, label: "Tasks" },
      { available: true, href: "/notifications", icon: Bell, label: "Notifications" },
      { available: true, href: "/imports", icon: Upload, label: "Imports" },
      { available: true, href: "/integrations", icon: Plug, label: "Integrations" },
    ],
  },
  {
    label: "Reporting",
    items: [
      { available: true, href: "/reports", icon: ChartColumn, label: "Reports" },
      { available: true, href: "/duplicates", icon: Copy, label: "Duplicates" },
      { available: true, href: "/audit-log", icon: History, label: "Audit history" },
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
      },
      { available: true, href: "/settings/members", icon: UsersRound, label: "Members" },
      { available: true, href: "/settings/teams", icon: Users, label: "Teams" },
      { available: true, href: "/settings/roles", icon: ShieldCheck, label: "Roles & permissions" },
      {
        available: true,
        href: "/settings/custom-fields",
        icon: SlidersHorizontal,
        label: "Custom fields",
      },
      { available: true, href: "/settings/pipeline", icon: GitBranch, label: "Pipeline settings" },
    ],
  },
  {
    label: "Account",
    items: [
      { available: true, href: "/account/profile", icon: CircleUser, label: "Profile" },
      { available: true, href: "/account/preferences", icon: UserCog, label: "Preferences" },
      { available: true, href: "/account/security", icon: KeyRound, label: "Security" },
      { available: true, href: "/account/notifications", icon: BellRing, label: "Notifications" },
      { available: true, href: "/account/sessions", icon: MonitorSmartphone, label: "Sessions" },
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
