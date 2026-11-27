import Link from "next/link";
import type { ReactNode } from "react";

import { AccountNav } from "@/features/account/components/account-nav";
import { Logo } from "@/components/shared/logo";
import { requireSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AccountLayout({ children }: { children: ReactNode }) {
  await requireSession();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link className="rounded-md" href="/dashboard">
            <Logo />
          </Link>
          <Link
            className="text-sm font-medium text-slate-600 hover:text-slate-900"
            href="/dashboard"
          >
            Back to dashboard
          </Link>
        </div>
      </header>
      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <AccountNav />
        <main className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
