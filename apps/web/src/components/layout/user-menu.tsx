"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import type { AuthUser } from "@orbitcrm/contracts";
import { Avatar, Badge, Separator, cn } from "@orbitcrm/ui";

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
  useDismissable(containerRef, open, () => setOpen(false));
  const displayName = user.name?.trim() || user.email;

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
        className="flex items-center gap-1.5 rounded-lg p-1 transition-colors hover:bg-slate-100"
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        <Avatar name={displayName} size="sm" />
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "hidden size-4 text-slate-400 transition-transform sm:block",
            open && "rotate-180",
          )}
        />
      </button>

      {open ? (
        <div
          className="absolute top-full right-0 z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
          role="menu"
        >
          <div className="flex items-center gap-2.5 px-3 py-2">
            <Avatar name={displayName} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{displayName}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
          </div>
          <Separator className="my-1" />
          <button
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-400"
            disabled
            role="menuitem"
            type="button"
          >
            Account settings
            <Badge className="px-2 py-0 text-[10px]" variant="neutral">
              Soon
            </Badge>
          </button>
          <Link
            className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
            href="/"
            onClick={() => setOpen(false)}
            role="menuitem"
          >
            View public site
          </Link>
          <button
            className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-60"
            disabled={signingOut}
            onClick={handleSignOut}
            role="menuitem"
            type="button"
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
          {error ? (
            <p className="px-3 py-2 text-xs leading-5 text-red-700" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
