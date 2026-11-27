import { cva, type VariantProps } from "class-variance-authority";
import type { AriaRole, HTMLAttributes } from "react";

import { cn } from "../lib/utils";

const alertVariants = cva("rounded-xl border px-4 py-3 text-sm leading-6", {
  variants: {
    variant: {
      info: "border-sky-200 bg-sky-50 text-sky-900",
      success: "border-emerald-200 bg-emerald-50 text-emerald-900",
      warning: "border-amber-200 bg-amber-50 text-amber-900",
      danger: "border-red-200 bg-red-50 text-red-900",
      neutral: "border-slate-200 bg-slate-50 text-slate-700",
    },
  },
  defaultVariants: {
    variant: "info",
  },
});

type AlertProps = HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof alertVariants> & {
    role?: AriaRole;
    title?: string;
  };

// Defaults to a polite status live region; callers handling errors should pass role="alert".
export function Alert({
  children,
  className,
  role = "status",
  title,
  variant,
  ...props
}: AlertProps) {
  return (
    <div className={cn(alertVariants({ variant }), className)} role={role} {...props}>
      {title ? <p className="font-semibold">{title}</p> : null}
      {children ? <div className={title ? "mt-1" : undefined}>{children}</div> : null}
    </div>
  );
}
