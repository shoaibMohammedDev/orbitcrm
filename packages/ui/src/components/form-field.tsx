import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

import { cn } from "../lib/utils";

import { Label } from "./label";

type FormFieldProps = {
  children: ReactNode;
  className?: string;
  error?: string | undefined;
  hint?: string | undefined;
  htmlFor: string;
  label: string;
  required?: boolean;
};

export function FormField({
  children,
  className,
  error,
  hint,
  htmlFor,
  label,
  required = false,
}: FormFieldProps) {
  // Hint and error paragraphs use ids derived from htmlFor so inputs can reference them via
  // aria-describedby. The required asterisk is decorative; sr-only text conveys "required".
  const hintId = hint ? `${htmlFor}-hint` : undefined;
  const errorId = error ? `${htmlFor}-error` : undefined;
  const describedBy =
    [hint && !error ? hintId : undefined, errorId].filter(Boolean).join(" ") || undefined;
  const field = isValidElement(children)
    ? cloneElement(children as ReactElement<Record<string, unknown>>, {
        "aria-describedby": describedBy,
      })
    : children;

  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {required ? (
          <span aria-hidden="true" className="ml-0.5 text-danger">
            *
          </span>
        ) : null}
        {required ? <span className="sr-only"> (required)</span> : null}
      </Label>
      {field}
      {hint && !error ? (
        <p className="text-xs leading-5 text-muted-foreground" id={hintId}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="text-xs leading-5 font-medium text-danger" id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
