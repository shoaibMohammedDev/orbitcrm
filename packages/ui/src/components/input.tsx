import type { InputHTMLAttributes } from "react";

import { cn } from "../lib/utils";

const fieldClasses =
  "w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-brand-600 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 aria-invalid:border-red-500 aria-invalid:ring-2 aria-invalid:ring-red-100";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn("h-10", fieldClasses, className)} {...props} />;
}

export function fieldBaseClasses(className?: string) {
  return cn(fieldClasses, className);
}
