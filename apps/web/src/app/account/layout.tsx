import Link from "next/link";
import type { ReactNode } from "react";

import { AccountNav } from "@/features/account/components/account-nav";
import { Logo } from "@/components/shared/logo";
import { requireSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AccountLayout({ children }: { children: ReactNode }) {
  await requireSession();

  return (
    <div className="flex min-h-screen flex-col bg-surface-muted">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[200] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        href="#main-content"
      >
        Skip to content
      </a>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link className="rounded-md" href="/dashboard">
            <Logo />
          </Link>
          <Link
            className="text-sm font-medium text-muted-foreground hover:text-foreground"
            href="/dashboard"
          >
            Back to dashboard
          </Link>
        </div>
      </header>
      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <AccountNav />
        <main
          className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8"
          id="main-content"
          tabIndex={-1}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
