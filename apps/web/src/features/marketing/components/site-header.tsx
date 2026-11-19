import { Menu } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@orbitcrm/ui";

import { Logo } from "@/components/shared/logo";

const links = [
  { href: "/product", label: "Product" },
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/contact", label: "Contact" },
] as const;

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <nav
        aria-label="Primary"
        className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8"
      >
        <Link className="rounded-md" href="/">
          <Logo />
        </Link>

        <ul className="hidden items-center gap-7 md:flex">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
                href={link.href}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-2 md:flex">
          <Link
            className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:text-slate-900"
            href="/login"
          >
            Sign in
          </Link>
          <Link className={buttonVariants({ size: "sm" })} href="/register">
            Get started
          </Link>
        </div>

        <details className="group relative md:hidden">
          <summary className="flex size-10 cursor-pointer list-none items-center justify-center rounded-lg border border-slate-200 text-slate-700 [&::-webkit-details-marker]:hidden">
            <Menu aria-hidden="true" className="size-5" />
            <span className="sr-only">Open navigation menu</span>
          </summary>
          <div className="absolute top-12 right-0 w-60 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
            <ul className="space-y-1">
              {links.map((link) => (
                <li key={link.href}>
                  <Link
                    className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    href={link.href}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-3 grid gap-2 border-t border-slate-100 pt-3">
              <Link
                className={buttonVariants({ variant: "secondary" })}
                href="/login"
              >
                Sign in
              </Link>
              <Link className={buttonVariants()} href="/register">
                Get started
              </Link>
            </div>
          </div>
        </details>
      </nav>
    </header>
  );
}
