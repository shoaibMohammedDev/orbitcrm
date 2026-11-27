import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Joins class values and resolves conflicting Tailwind utilities so later classes win.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
