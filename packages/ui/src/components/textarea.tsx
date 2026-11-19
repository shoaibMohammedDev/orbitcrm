import type { TextareaHTMLAttributes } from "react";

import { cn } from "../lib/utils";

import { fieldBaseClasses } from "./input";

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea className={fieldBaseClasses(cn("min-h-24 py-2.5", className))} {...props} />
  );
}
