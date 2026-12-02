"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import type { AuthWorkspace } from "@orbitcrm/contracts";
import { Badge, cn } from "@orbitcrm/ui";

import { Logo } from "@/components/shared/logo";
import { useFilteredNavigation } from "@/hooks/use-filtered-navigation";

import { WorkspaceSwitcher } from "./workspace-switcher";

type SidebarNavProps = {
  activeWorkspace: AuthWorkspace;
  collapsed?: boolean;
  memberships: AuthWorkspace[];
  onNavigate?: () => void;
  onToggle?: () => void;
};

export function SidebarNav({
  activeWorkspace,
  collapsed = false,
  memberships,
  onNavigate,
  onToggle,
}: SidebarNavProps) {
  const pathname = usePathname();
  const navigation = useFilteredNavigation(activeWorkspace.role);
  const navigationProps = onNavigate ? { onClick: onNavigate } : {};

  return (
    <div className="flex h-full flex-col bg-surface">
      <div
        className={cn(
          "flex h-16 shrink-0 items-center border-b border-border",
          collapsed ? "gap-1 px-2" : "justify-between px-4",
        )}
      >
        <Link className="rounded-md" href="/dashboard" {...navigationProps}>
          <Logo wordmark={!collapsed} />
        </Link>
        {onToggle ? (
          <button
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
            onClick={onToggle}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            type="button"
          >
            {collapsed ? (
              <PanelLeftOpen aria-hidden="true" className="size-4" />
            ) : (
              <PanelLeftClose aria-hidden="true" className="size-4" />
            )}
          </button>
        ) : null}
      </div>

      <div className={cn("shrink-0 py-3", collapsed ? "px-3" : "px-4")}>
        <WorkspaceSwitcher
          activeWorkspace={activeWorkspace}
          collapsed={collapsed}
          memberships={memberships}
        />
      </div>

      <nav aria-label="Workspace" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {navigation.map((group, groupIndex) => (
          <div key={group.label}>
            {groupIndex > 0 && collapsed ? (
              <div className="mx-2 my-2 border-t border-border" />
            ) : null}
            <p
              className={cn(
                "px-2 pt-4 pb-1 text-[10px] font-semibold tracking-[0.16em] uppercase",
                collapsed ? "sr-only" : "text-subtle-foreground",
              )}
            >
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active =
                  item.available === true &&
                  (pathname === item.href || pathname.startsWith(`${item.href}/`));
                const Icon = item.icon;
                const itemClassName = cn(
                  "relative flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                  collapsed && "justify-center px-0",
                  active
                    ? "bg-brand-soft font-semibold text-primary"
                    : item.available
                      ? "text-foreground hover:bg-surface-muted"
                      : "text-subtle-foreground",
                );

                const content = (
                  <>
                    {active && !collapsed ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-1/2 left-0 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary"
                      />
                    ) : null}
                    <Icon aria-hidden="true" className="size-4 shrink-0" />
                    {collapsed ? (
                      <span className="sr-only">{item.label}</span>
                    ) : (
                      <span className="truncate">{item.label}</span>
                    )}
                    {!collapsed && !item.available ? (
                      <Badge className="ml-auto px-2 py-0 text-[10px]" variant="neutral">
                        Soon
                      </Badge>
                    ) : null}
                  </>
                );

                return (
                  <li key={item.href}>
                    {item.available ? (
                      <Link
                        className={itemClassName}
                        href={item.href}
                        {...navigationProps}
                        {...(active ? { "aria-current": "page" as const } : {})}
                        {...(collapsed ? { title: item.label } : {})}
                      >
                        {content}
                      </Link>
                    ) : (
                      <span
                        aria-disabled="true"
                        className={cn(itemClassName, "cursor-not-allowed")}
                        title={
                          collapsed
                            ? `${item.label} — coming soon`
                            : "Coming in a later implementation stage"
                        }
                      >
                        {content}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}
