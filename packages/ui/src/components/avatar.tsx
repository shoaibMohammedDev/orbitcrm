import { cn } from "../lib/utils";

const sizes = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-12 text-base",
} as const;

type AvatarProps = {
  className?: string;
  name: string;
  size?: keyof typeof sizes;
};

export function Avatar({ className, name, size = "md" }: AvatarProps) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();

  return (
    <span
      aria-label={name}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-800 ring-1 ring-inset ring-brand-200",
        sizes[size],
        className,
      )}
      role="img"
      title={name}
    >
      <span aria-hidden="true">{initials || "?"}</span>
    </span>
  );
}
