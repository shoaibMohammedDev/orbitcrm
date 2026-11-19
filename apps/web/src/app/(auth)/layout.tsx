import Link from "next/link";
import type { ReactNode } from "react";

import { Logo } from "@/components/shared/logo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link className="rounded-md" href="/">
            <Logo />
          </Link>
          <Link
            className="rounded-md text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
            href="/"
          >
            Back to home
          </Link>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-md">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            {children}
          </div>
          <p className="mt-6 text-center text-xs leading-5 text-slate-500">
            Sign in with Google or your email and password. Every new account gets a
            personal workspace.{" "}
            <Link
              className="underline underline-offset-4 hover:text-slate-700"
              href="/features"
            >
              Review the product scope
            </Link>
            .
          </p>
        </div>
      </main>
    </div>
  );
}
