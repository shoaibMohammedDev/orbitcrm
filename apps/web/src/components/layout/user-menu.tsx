"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import type { AuthUser } from "@orbitcrm/contracts";
import { Avatar, Separator, cn } from "@orbitcrm/ui";

import { useDismissable } from "@/hooks/use-dismissable";
import { API_BASE_URL } from "@/lib/api-base-url";

type UserMenuProps = {
  user: AuthUser;
};

export function UserMenu({ user }: UserMenuProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  useDismissable(containerRef, open, () => setOpen(false));
  const displayName = user.name?.trim() || user.email;

  useEffect(() => {
    if (open) {
      menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    }
  }, [open]);

  async function handleSignOut() {
    setSigningOut(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/logout`, {
        credentials: "include",
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Sign out failed");
      }

      setOpen(false);
      router.replace("/login");
      router.refresh();
    } catch {
      setError("Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Open account menu"
        className="flex items-center gap-1.5 rounded-lg p-1 transition-colors hover:bg-surface-muted"
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        <Avatar name={displayName} size="sm" />
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "hidden size-4 text-subtle-foreground transition-transform sm:block",
            open && "rotate-180",
          )}
        />
      </button>

      {open ? (
        <div
          className="absolute top-full right-0 z-50 mt-2 w-64 rounded-xl border border-border bg-surface p-1.5 shadow-lg"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              setOpen(false);
              return;
            }

            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
              return;
            }

            event.preventDefault();
            const items = Array.from(
              event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'),
            );
            const current = items.indexOf(document.activeElement as HTMLElement);
            const offset = event.key === "ArrowDown" ? 1 : -1;
            const next = (current + offset + items.length) % items.length;
            items[next]?.focus();
          }}
          ref={menuRef}
          role="menu"
        >
          <div className="flex items-center gap-2.5 px-3 py-2">
            <Avatar name={displayName} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{displayName}</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            </div>
          </div>
          <Separator className="my-1" />
          <Link
            className="block rounded-lg px-3 py-2 text-sm text-foreground hover:bg-surface-muted"
            href="/account/profile"
            onClick={() => setOpen(false)}
            role="menuitem"
          >
            Account settings
          </Link>
          <Link
            className="block rounded-lg px-3 py-2 text-sm text-foreground hover:bg-surface-muted"
            href="/"
            onClick={() => setOpen(false)}
            role="menuitem"
          >
            View public site
          </Link>
          <button
            className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm text-foreground hover:bg-surface-muted disabled:pointer-events-none disabled:opacity-60"
            disabled={signingOut}
            onClick={handleSignOut}
            role="menuitem"
            type="button"
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
          {error ? (
            <p className="px-3 py-2 text-xs leading-5 text-danger" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
