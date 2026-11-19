import type { SelectHTMLAttributes } from "react";

import { fieldBaseClasses } from "./input";

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={fieldBaseClasses(`h-10 pr-8 ${className ?? ""}`)} {...props} />;
}
