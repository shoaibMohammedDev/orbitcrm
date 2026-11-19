import type { InputHTMLAttributes } from "react";

import { cn } from "../lib/utils";

export function Radio({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn("size-4 accent-brand-700 disabled:cursor-not-allowed", className)}
      type="radio"
      {...props}
    />
  );
}
