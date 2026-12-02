import type { ElementType, ReactNode } from "react";

import { cn } from "../lib/utils";

export type BreadcrumbItem = {
  href?: string;
  label: string;
};

type BreadcrumbLinkProps = {
  children: ReactNode;
  className?: string;
  href: string;
};

type BreadcrumbProps = {
  className?: string;
  items: BreadcrumbItem[];
  linkComponent?: ElementType<BreadcrumbLinkProps>;
};

export function Breadcrumb({ className, items, linkComponent }: BreadcrumbProps) {
  const LinkComponent = linkComponent ?? "a";

  return (
    <nav aria-label="Breadcrumb" className={cn("min-w-0", className)}>
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;

          return (
            <li className="flex min-w-0 items-center gap-1.5" key={`${item.label}-${index}`}>
              {index > 0 ? (
                <svg
                  aria-hidden="true"
                  className="size-4 shrink-0 text-subtle-foreground"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.5}
                  viewBox="0 0 24 24"
                >
                  <path d="m9 6 6 6-6 6" />
                </svg>
              ) : null}
              {item.href && !isLast ? (
                <LinkComponent
                  className="truncate rounded-sm transition-colors hover:text-foreground"
                  href={item.href}
                >
                  {item.label}
                </LinkComponent>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className={cn("truncate", isLast && "font-medium text-foreground")}
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
