"use client";

import { useState, type ReactNode } from "react";

import type { AuthSession, AuthWorkspace } from "@orbitcrm/contracts";
import { cn } from "@orbitcrm/ui";

import { CommandPalette } from "@/features/search/components/command-palette";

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
  const [paletteOpen, setPaletteOpen] = useState(false);
  const workspace = session.activeWorkspace;

  return (
    <div className="min-h-screen bg-slate-50">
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
          <Topbar
            onOpenMobileNav={() => setMobileOpen(true)}
            onOpenSearch={() => setPaletteOpen(true)}
            user={session.user}
          />
          <main className="flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            <div className="mx-auto w-full max-w-7xl">{children}</div>
          </main>
        </div>
      </div>

      <MobileNav
        activeWorkspace={workspace}
        memberships={session.memberships}
        onClose={() => setMobileOpen(false)}
        open={mobileOpen}
      />

      <CommandPalette
        onClose={() => setPaletteOpen(false)}
        onOpen={() => setPaletteOpen(true)}
        open={paletteOpen}
      />
    </div>
  );
}
