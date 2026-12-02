import type { InputHTMLAttributes } from "react";

import { cn } from "../lib/utils";

const fieldClasses =
  "w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground transition-colors placeholder:text-subtle-foreground hover:border-border focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-muted-foreground aria-invalid:border-danger aria-invalid:ring-2 aria-invalid:ring-danger/20";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn("h-10", fieldClasses, className)} {...props} />;
}

export function fieldBaseClasses(className?: string) {
  return cn(fieldClasses, className);
}
