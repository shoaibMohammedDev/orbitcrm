"use client";

import { useEffect, useId, useRef } from "react";

import { cn } from "../lib/utils";

import { Button } from "./button";

type ConfirmDialogProps = {
  busy?: boolean;
  cancelLabel?: string;
  className?: string;
  confirmLabel?: string;
  description?: string | undefined;
  onCancel: () => void;
  onConfirm: () => void;
  open: boolean;
  title: string;
  variant?: "primary" | "danger";
};

/*
 * Native <dialog> provides the focus trap, Escape handling, and top-layer rendering. The parent
 * owns `open`; this component only mirrors it into showModal()/close().
 */
export function ConfirmDialog({
  busy = false,
  cancelLabel = "Cancel",
  className,
  confirmLabel = "Confirm",
  description,
  onCancel,
  onConfirm,
  open,
  title,
  variant = "primary",
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      aria-describedby={description ? descriptionId : undefined}
      aria-labelledby={titleId}
      className={cn(
        "m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-border bg-surface p-0 text-foreground shadow-xl",
        className,
      )}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
      ref={dialogRef}
    >
      <div className="p-5 sm:p-6">
        <h2 className="text-base font-semibold text-foreground" id={titleId}>
          {title}
        </h2>
        {description ? (
          <p className="mt-2 text-sm leading-6 text-muted-foreground" id={descriptionId}>
            {description}
          </p>
        ) : null}
      </div>
      <div className="flex justify-end gap-2 border-t border-border px-5 py-4 sm:px-6">
        <Button autoFocus disabled={busy} onClick={onCancel} type="button" variant="secondary">
          {cancelLabel}
        </Button>
        <Button disabled={busy} onClick={onConfirm} type="button" variant={variant}>
          {busy ? "Working…" : confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
