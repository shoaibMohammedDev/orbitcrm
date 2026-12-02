import { cva, type VariantProps } from "class-variance-authority";
import type { AriaRole, HTMLAttributes } from "react";

import { cn } from "../lib/utils";

const alertVariants = cva("rounded-xl border px-4 py-3 text-sm leading-6", {
  variants: {
    variant: {
      info: "border-info/30 bg-info-soft text-info",
      success: "border-success/30 bg-success-soft text-success",
      warning: "border-warning/30 bg-warning-soft text-warning",
      danger: "border-danger/30 bg-danger-soft text-danger",
      neutral: "border-border bg-surface-muted text-muted-foreground",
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
