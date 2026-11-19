import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";

import { cn } from "../lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
  {
    variants: {
      variant: {
        neutral: "bg-slate-100 text-slate-700",
        brand: "bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-100",
        success: "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-100",
        warning: "bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-100",
        danger: "bg-red-50 text-red-800 ring-1 ring-inset ring-red-100",
        info: "bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-100",
        outline: "border border-slate-300 text-slate-600",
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
