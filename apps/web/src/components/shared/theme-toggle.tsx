"use client";

import { Monitor, Moon, Sun } from "lucide-react";

import { cn } from "@orbitcrm/ui";

import { useTheme } from "@/providers/theme-provider";

const labels = {
  dark: "Switch to system theme",
  light: "Switch to dark theme",
  system: "Switch to light theme",
} as const;

export function ThemeToggle({ className }: { className?: string }) {
  const { cycleTheme, theme } = useTheme();
  const Icon = theme === "light" ? Sun : theme === "dark" ? Moon : Monitor;

  return (
    <button
      aria-label={labels[theme]}
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground",
        className,
      )}
      onClick={cycleTheme}
      title={labels[theme]}
      type="button"
    >
      <Icon aria-hidden="true" className="size-5" />
    </button>
  );
}
