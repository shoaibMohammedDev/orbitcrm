import type { ReactNode } from "react";

import { cn } from "../lib/utils";

type ErrorStateProps = {
  action?: ReactNode;
  className?: string;
  description?: string;
  title?: string;
};

export function ErrorState({
  action,
  className,
  description = "Something went wrong while loading this content. Try again in a moment.",
  title = "Unable to load this page",
}: ErrorStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-danger/30 bg-danger-soft/60 px-6 py-12 text-center",
        className,
      )}
      role="alert"
    >
      <span className="flex size-11 items-center justify-center rounded-full bg-red-100 text-danger">
        <svg
          aria-hidden="true"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          viewBox="0 0 24 24"
        >
          <path d="M12 8v5M12 16.5h.01" />
          <path d="M10.3 4.3 2.9 17a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z" />
        </svg>
      </span>
      <h2 className="mt-4 text-base font-semibold text-foreground">{title}</h2>
      <p className="mt-1.5 max-w-md text-sm leading-6 text-muted-foreground">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
