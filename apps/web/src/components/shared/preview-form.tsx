"use client";

import { useState, type FormHTMLAttributes, type ReactNode } from "react";

import { Alert } from "@orbitcrm/ui";

type PreviewFormProps = FormHTMLAttributes<HTMLFormElement> & {
  previewNotice?: {
    description: ReactNode;
    title: string;
  };
};

export function PreviewForm({ children, previewNotice, ...props }: PreviewFormProps) {
  const [submitted, setSubmitted] = useState(false);

  return (
    <form
      {...props}
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(true);
      }}
    >
      {children}
      {submitted && previewNotice ? (
        <Alert className="mt-4" title={previewNotice.title} variant="info">
          {previewNotice.description}
        </Alert>
      ) : null}
    </form>
  );
}
