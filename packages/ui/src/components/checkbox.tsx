import type { InputHTMLAttributes } from "react";

import { cn } from "../lib/utils";

export function Checkbox({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "size-4 rounded border-slate-300 accent-brand-700 disabled:cursor-not-allowed",
        className,
      )}
      type="checkbox"
      {...props}
    />
  );
}
