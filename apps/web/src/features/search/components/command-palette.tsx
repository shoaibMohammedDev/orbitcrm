"use client";

import { CornerDownLeft, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";

import type { SearchResponse, SearchResultItem } from "@orbitcrm/contracts";
import { Button, Skeleton } from "@orbitcrm/ui";

import { recordHref } from "@/features/crm/lib/record-links";
import { API_BASE_URL } from "@/lib/api-base-url";

type CommandPaletteProps = {
  onClose: () => void;
  onOpen: () => void;
  open: boolean;
};

function listHref(entityType: string): string {
  if (entityType === "company") return "/companies";
  if (entityType === "contact") return "/contacts";
  if (entityType === "deal") return "/deals";
  return "/leads";
}

export function CommandPalette({ onClose, onOpen, open }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    function handleShortcut(event: globalThis.KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (open) {
          onClose();
        } else {
          onOpen();
        }
      }
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [onClose, onOpen, open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previous = document.activeElement as HTMLElement | null;
    setQuery("");
    setResults([]);
    setSearched(false);
    setActiveIndex(0);

    const frame = requestAnimationFrame(() => inputRef.current?.focus());

    function keepFocus(event: FocusEvent) {
      if (dialogRef.current && !dialogRef.current.contains(event.target as Node)) {
        inputRef.current?.focus();
      }
    }

    document.addEventListener("focusin", keepFocus);

    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("focusin", keepFocus);
      previous?.focus();
    };
  }, [open]);

  useEffect(() => {
    const term = query.trim();

    if (term.length < 2) {
      setResults([]);
      setSearching(false);
      setSearched(false);
      return;
    }

    let active = true;
    setSearching(true);

    const timer = setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch(`${API_BASE_URL}/search?q=${encodeURIComponent(term)}`, {
            credentials: "include",
          });

          if (!response.ok) {
            throw new Error("search failed");
          }

          const data = (await response.json()) as SearchResponse;
          if (active) {
            setResults(data.results);
            setSearched(true);
          }
        } catch {
          if (active) {
            setResults([]);
            setSearched(true);
          }
        } finally {
          if (active) {
            setSearching(false);
          }
        }
      })();
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [results]);

  useEffect(() => {
    optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  function navigate(result: SearchResultItem) {
    const href = recordHref(result.entityType, result.id) ?? listHref(result.entityType);
    onClose();
    router.push(href);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (results.length ? (index + 1) % results.length : 0));
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) =>
        results.length ? (index - 1 + results.length) % results.length : 0,
      );
      return;
    }

    if (event.key === "Enter") {
      const result = results[activeIndex];
      if (result) {
        event.preventDefault();
        navigate(result);
      }
      return;
    }

    if (event.key === "Tab") {
      const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      );

      if (!focusables || focusables.length === 0) {
        return;
      }

      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  if (!open) {
    return null;
  }

  const activeResult = results[activeIndex];
  const announcement = searching
    ? "Searching records"
    : searched
      ? results.length === 0
        ? "No matching records."
        : `${results.length} results. ${activeResult?.title ?? ""}, ${activeIndex + 1} of ${results.length}`
      : "";

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-overlay px-4 pt-[12vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        aria-label="Command palette"
        aria-modal="true"
        className="w-full max-w-xl overflow-hidden rounded-2xl bg-surface shadow-2xl"
        onKeyDown={handleKeyDown}
        ref={dialogRef}
        role="dialog"
      >
        <div className="flex items-center gap-3 border-b border-border px-4">
          <Search aria-hidden="true" className="size-5 shrink-0 text-subtle-foreground" />
          <input
            aria-activedescendant={activeResult ? `palette-option-${activeIndex}` : undefined}
            aria-autocomplete="list"
            aria-controls="command-palette-results"
            aria-expanded={searched}
            aria-label="Search all records"
            autoComplete="off"
            className="h-14 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-subtle-foreground"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search leads, companies, contacts, deals…"
            ref={inputRef}
            role="combobox"
            type="search"
            value={query}
          />
          <Button aria-label="Close command palette" onClick={onClose} size="icon" variant="ghost">
            <X aria-hidden="true" className="size-4" />
          </Button>
        </div>

        <div aria-live="polite" className="sr-only">
          {announcement}
        </div>

        <div className="max-h-96 overflow-y-auto p-2" id="command-palette-results" role="listbox">
          {query.trim().length < 2 ? (
            <div className="px-3 py-8 text-center">
              <p className="text-sm text-muted-foreground">
                Type at least two characters to search.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-4 text-xs text-muted-foreground">
                <span>
                  <kbd className="rounded border border-border px-1.5 py-0.5">↑↓</kbd> navigate
                </span>
                <span>
                  <kbd className="rounded border border-border px-1.5 py-0.5">↵</kbd> open
                </span>
                <span>
                  <kbd className="rounded border border-border px-1.5 py-0.5">Esc</kbd> close
                </span>
              </div>
            </div>
          ) : searching && !searched ? (
            <div className="space-y-2 p-2">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : results.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">
              No matching records.
            </p>
          ) : (
            results.map((result, index) => (
              <div
                aria-selected={index === activeIndex}
                className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 ${index === activeIndex ? "bg-brand-soft" : ""}`}
                id={`palette-option-${index}`}
                key={`${result.entityType}-${result.id}`}
                onClick={(event: MouseEvent<HTMLDivElement>) => {
                  event.preventDefault();
                  navigate(result);
                }}
                onMouseEnter={() => setActiveIndex(index)}
                ref={(element) => {
                  optionRefs.current[index] = element;
                }}
                role="option"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {result.title}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {result.subtitle}
                  </span>
                </span>
                {index === activeIndex ? (
                  <CornerDownLeft aria-hidden="true" className="size-4 shrink-0 text-primary" />
                ) : null}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
          <span>Search the workspace</span>
          <Link className="hover:text-primary hover:underline" href="/reports" tabIndex={-1}>
            Reports
          </Link>
        </div>
      </div>
    </div>
  );
}
