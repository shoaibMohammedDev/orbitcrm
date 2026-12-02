import { cn } from "../lib/utils";

export function Spinner({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-sm text-muted-foreground", className)}>
      <svg
        aria-hidden="true"
        className="size-4 animate-spin"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        viewBox="0 0 24 24"
      >
        <circle className="opacity-25" cx="12" cy="12" r="9" />
        <path className="opacity-90" d="M21 12a9 9 0 0 0-9-9" strokeLinecap="round" />
      </svg>
      <span className="sr-only">Loading</span>
    </span>
  );
}
