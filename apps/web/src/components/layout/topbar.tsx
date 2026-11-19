"use client";

import { Bell, Menu, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import type { AuthUser } from "@orbitcrm/contracts";
import { Breadcrumb, Button } from "@orbitcrm/ui";

import { buildBreadcrumbs } from "./navigation";
import { UserMenu } from "./user-menu";

type TopbarProps = {
  onOpenMobileNav: () => void;
  user: AuthUser;
};

export function Topbar({ onOpenMobileNav, user }: TopbarProps) {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="flex h-16 items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
        <Button
          aria-label="Open navigation"
          className="lg:hidden"
          onClick={onOpenMobileNav}
          size="icon"
          variant="ghost"
        >
          <Menu aria-hidden="true" className="size-5" />
        </Button>

        <div className="min-w-0 flex-1">
          <Breadcrumb items={buildBreadcrumbs(pathname)} linkComponent={Link} />
        </div>

        <div className="relative hidden w-64 xl:block">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
          />
          <input
            aria-label="Search (coming soon)"
            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-500 placeholder:text-slate-400"
            disabled
            placeholder="Search — coming soon"
            title="Global search is not connected yet"
            type="search"
          />
        </div>

        <button
          aria-label="Notifications (coming soon)"
          className="flex size-10 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-60"
          disabled
          title="Notifications are not connected yet"
          type="button"
        >
          <Bell aria-hidden="true" className="size-5" />
        </button>

        <UserMenu user={user} />
      </div>
    </header>
  );
}
