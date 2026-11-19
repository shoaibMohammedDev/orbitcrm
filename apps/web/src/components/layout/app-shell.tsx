"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

import type { AuthSession, AuthWorkspace } from "@orbitcrm/contracts";
import { cn } from "@orbitcrm/ui";

import { MobileNav } from "./mobile-nav";
import { SidebarNav } from "./sidebar-nav";
import { Topbar } from "./topbar";

type AppShellProps = {
  children: ReactNode;
  session: AuthSession & { activeWorkspace: AuthWorkspace };
};

export function AppShell({ children, session }: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const workspace = session.activeWorkspace;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="border-b border-amber-200 bg-amber-50 px-4 py-2">
        <p className="mx-auto max-w-7xl text-center text-xs leading-5 text-amber-900">
          <span className="font-semibold">Sample data preview.</span> Authentication and
          workspace context are live; CRM records are not connected yet.{" "}
          <Link
            className="font-semibold underline underline-offset-2 hover:text-amber-950"
            href="/"
          >
            View public site
          </Link>
        </p>
      </div>

      <div className="flex">
        <aside
          className={cn(
            "sticky top-0 hidden h-screen shrink-0 border-r border-slate-200 bg-white transition-[width] duration-200 lg:block",
            collapsed ? "w-24" : "w-64",
          )}
        >
          <SidebarNav
            activeWorkspace={workspace}
            collapsed={collapsed}
            memberships={session.memberships}
            onToggle={() => setCollapsed((value) => !value)}
          />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar onOpenMobileNav={() => setMobileOpen(true)} user={session.user} />
          <main className="flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            <div className="mx-auto w-full max-w-7xl">{children}</div>
          </main>
          <footer className="border-t border-slate-200 px-4 py-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-7xl text-xs text-slate-500">
              OrbitCRM preview — CRM figures and records are sample data.
            </div>
          </footer>
        </div>
      </div>

      <MobileNav
        activeWorkspace={workspace}
        memberships={session.memberships}
        onClose={() => setMobileOpen(false)}
        open={mobileOpen}
      />
    </div>
  );
}
