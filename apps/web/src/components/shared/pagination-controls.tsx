"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@orbitcrm/ui";

type PaginationControlsProps = {
  onPageChange: (page: number) => void;
  page: number;
  pageSize: number;
  total: number;
};

export function PaginationControls({ onPageChange, page, pageSize, total }: PaginationControlsProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <nav
      aria-label="Pagination"
      className="mt-4 flex flex-wrap items-center justify-between gap-3"
    >
      <p className="text-sm text-slate-600">{total} records</p>
      <div className="flex items-center gap-2">
        <Button
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          size="sm"
          variant="secondary"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          Previous
        </Button>
        <span aria-live="polite" className="text-sm font-medium text-slate-700">
          Page {page} of {totalPages}
        </span>
        <Button
          aria-label="Next page"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          size="sm"
          variant="secondary"
        >
          Next
          <ChevronRight aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </nav>
  );
}
