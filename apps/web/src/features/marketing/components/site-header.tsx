"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { buttonVariants } from "@orbitcrm/ui";

import { Logo } from "@/components/shared/logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";

const links = [
  { href: "/product", label: "Product" },
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/contact", label: "Contact" },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/80 backdrop-blur">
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
                className="rounded-sm text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                href={link.href}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-2 md:flex">
          <ThemeToggle />
          <Link
            className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            href="/login"
          >
            Sign in
          </Link>
          <Link className={buttonVariants({ size: "sm" })} href="/register">
            Get started
          </Link>
        </div>

        <div className="relative flex items-center gap-1 md:hidden" ref={containerRef}>
          <ThemeToggle />
          <button
            aria-controls="mobile-navigation"
            aria-expanded={open}
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
            className="flex size-10 items-center justify-center rounded-lg border border-border text-foreground"
            onClick={() => setOpen((value) => !value)}
            ref={buttonRef}
            type="button"
          >
            {open ? (
              <X aria-hidden="true" className="size-5" />
            ) : (
              <Menu aria-hidden="true" className="size-5" />
            )}
          </button>
          {open ? (
            <div
              className="absolute top-12 right-0 w-60 rounded-xl border border-border bg-surface p-3 shadow-popover"
              id="mobile-navigation"
            >
              <ul className="space-y-1">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link
                      className="block rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-surface-muted"
                      href={link.href}
                      onClick={() => setOpen(false)}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-3 grid gap-2 border-t border-border pt-3">
                <Link className={buttonVariants({ variant: "secondary" })} href="/login">
                  Sign in
                </Link>
                <Link className={buttonVariants()} href="/register">
                  Get started
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      </nav>
    </header>
  );
}
