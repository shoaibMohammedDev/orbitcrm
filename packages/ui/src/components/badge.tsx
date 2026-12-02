import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";

import { cn } from "../lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
  {
    variants: {
      variant: {
        neutral: "bg-surface-muted text-foreground",
        brand:
          "bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-100 dark:bg-brand-950 dark:text-brand-200 dark:ring-brand-900",
        success: "bg-success-soft text-success ring-1 ring-inset ring-success/20",
        warning: "bg-warning-soft text-warning ring-1 ring-inset ring-warning/20",
        danger: "bg-danger-soft text-danger ring-1 ring-inset ring-danger/20",
        info: "bg-info-soft text-info ring-1 ring-inset ring-info/20",
        outline: "border border-border text-muted-foreground",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>;

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
