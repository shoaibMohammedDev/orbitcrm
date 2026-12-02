"use client";

import { Bell, Menu, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import type { AuthUser, NotificationDto } from "@orbitcrm/contracts";
import { Badge, Breadcrumb, Button } from "@orbitcrm/ui";

import { ThemeToggle } from "@/components/shared/theme-toggle";
import { SearchBox } from "@/features/search/components/search-box";
import { API_BASE_URL } from "@/lib/api-base-url";
import { buildBreadcrumbs } from "@/lib/navigation";
import { normalizePaginated } from "@/lib/pagination";

import { UserMenu } from "./user-menu";

type TopbarProps = {
  onOpenMobileNav: () => void;
  onOpenSearch: () => void;
  user: AuthUser;
};

export function Topbar({ onOpenMobileNav, onOpenSearch, user }: TopbarProps) {
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const loadUnreadCount = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/notifications`, {
        credentials: "include",
      });

      if (!response.ok) {
        return;
      }

      const notifications = normalizePaginated<NotificationDto>(await response.json()).items;
      setUnreadCount(notifications.filter((item) => item.readAt === null).length);
    } catch {
      setUnreadCount(0);
    }
  }, []);

  useEffect(() => {
    void loadUnreadCount();

    const handleChange = () => void loadUnreadCount();
    window.addEventListener("orbitcrm:notifications-changed", handleChange);

    return () => {
      window.removeEventListener("orbitcrm:notifications-changed", handleChange);
    };
  }, [loadUnreadCount]);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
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

        <div className="hidden w-48 md:block lg:w-64">
          <SearchBox />
        </div>

        <Button
          aria-label="Open command palette"
          className="hidden gap-2 md:inline-flex"
          onClick={onOpenSearch}
          variant="secondary"
        >
          <Search aria-hidden="true" className="size-4" />
          <span className="text-xs text-muted-foreground">⌘K</span>
        </Button>

        <Button
          aria-expanded={mobileSearchOpen}
          aria-label="Search"
          className="md:hidden"
          onClick={() => setMobileSearchOpen((value) => !value)}
          size="icon"
          variant="ghost"
        >
          <Search aria-hidden="true" className="size-5" />
        </Button>

        <ThemeToggle />

        <Link
          aria-label="Notifications"
          className="relative flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
          href="/notifications"
        >
          <Bell aria-hidden="true" className="size-5" />
          {unreadCount > 0 ? (
            <Badge
              className="absolute -top-0.5 -right-0.5 min-w-4 justify-center px-1 text-[10px]"
              variant="danger"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </Badge>
          ) : null}
        </Link>

        <UserMenu user={user} />
      </div>

      {mobileSearchOpen ? (
        <div className="border-t border-border px-4 py-3 sm:px-6 md:hidden">
          <SearchBox autoFocus />
        </div>
      ) : null}
    </header>
  );
}
