import { cn } from "@orbitcrm/ui";

type LogoProps = {
  className?: string;
  tone?: "dark" | "light";
  wordmark?: boolean;
};

export function Logo({ className, tone = "dark", wordmark = true }: LogoProps) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <span
        aria-hidden="true"
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg text-white",
          tone === "light" ? "bg-brand-500" : "bg-brand-700",
        )}
      >
        <svg
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.6}
          viewBox="0 0 24 24"
        >
          <circle cx="12" cy="12" r="3" />
          <ellipse cx="12" cy="12" rx="9" ry="4.5" transform="rotate(-30 12 12)" />
          <circle cx="19" cy="8" fill="currentColor" r="1.4" stroke="none" />
        </svg>
      </span>
      {wordmark ? (
        <span
          className={cn(
            "text-lg font-semibold tracking-tight",
            tone === "light" ? "text-white" : "text-foreground",
          )}
        >
          OrbitCRM
        </span>
      ) : null}
    </span>
  );
}
