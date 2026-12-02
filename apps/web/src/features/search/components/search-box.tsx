"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import type { SearchResponse } from "@orbitcrm/contracts";
import { Skeleton } from "@orbitcrm/ui";

import { useDismissable } from "@/hooks/use-dismissable";
import { API_BASE_URL } from "@/lib/api-base-url";

export function SearchBox({ autoFocus = false }: { autoFocus?: boolean }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useDismissable(containerRef, open, () => setOpen(false));

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus();
    }
  }, [autoFocus]);

  /*
   * Requests are debounced by 250 ms and skipped for terms shorter than two
   * characters. The `active` flag is invalidated on every query change so a
   * response for a stale term cannot overwrite newer results.
   */
  useEffect(() => {
    const term = query.trim();

    if (term.length < 2) {
      setResults(null);
      setSearching(false);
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
            setResults(data);
            setOpen(true);
          }
        } catch {
          if (active) {
            setResults({ query: term, results: [] });
            setOpen(true);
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

  return (
    <div className="relative w-full" ref={containerRef}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle-foreground"
      />
      <input
        aria-autocomplete="list"
        aria-controls="crm-search-results"
        aria-expanded={open && query.trim().length >= 2}
        aria-label="Search CRM records"
        className="h-9 w-full rounded-lg border border-border bg-surface-muted pr-3 pl-9 text-sm text-foreground placeholder:text-subtle-foreground focus:border-primary focus:outline-none"
        onChange={(event) => setQuery(event.target.value)}
        onFocus={() => {
          if (results) {
            setOpen(true);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false);
            event.currentTarget.blur();
            return;
          }

          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const container = event.currentTarget.parentElement;
            const options = Array.from(
              container?.querySelectorAll<HTMLElement>('[role="option"]') ?? [],
            );
            if (options.length > 0) {
              options[0]?.focus();
            }
          }
        }}
        placeholder="Search leads, companies, deals…"
        ref={inputRef}
        role="combobox"
        type="search"
        value={query}
      />
      {/* Results are exposed as a listbox of options; Escape dismisses the popover and blurs the search input. */}
      {open && query.trim().length >= 2 ? (
        <div
          aria-label="Search results"
          className="absolute top-full right-0 left-0 z-50 mt-2 max-h-96 overflow-y-auto rounded-xl border border-border bg-surface p-1.5 shadow-lg"
          id="crm-search-results"
          role="listbox"
        >
          {searching && !results ? (
            <div className="space-y-2 p-2">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : results && results.results.length > 0 ? (
            results.results.map((result, index) => {
              const section =
                index === 0 || results.results[index - 1]?.entityType !== result.entityType
                  ? result.entityType
                  : null;
              // Entity types map to their list routes; the query is carried in
              // the link so the destination applies the same client-side filter.
              const path =
                result.entityType === "company"
                  ? "companies"
                  : result.entityType === "contact"
                    ? "contacts"
                    : result.entityType === "deal"
                      ? "deals"
                      : "leads";

              return (
                <div key={`${result.entityType}-${result.id}`}>
                  {section ? (
                    <p className="px-2 pt-2 pb-1 text-[10px] font-semibold tracking-wide text-subtle-foreground uppercase">
                      {section}s
                    </p>
                  ) : null}
                  <Link
                    className="block rounded-lg px-2 py-2 hover:bg-surface-muted focus:bg-surface-muted"
                    href={`/${path}/${result.id}`}
                    onClick={() => setOpen(false)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") {
                        setOpen(false);
                        inputRef.current?.focus();
                      }
                    }}
                    role="option"
                    tabIndex={-1}
                  >
                    <span className="block truncate text-sm font-medium text-foreground">
                      {result.title}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {result.subtitle}
                    </span>
                  </Link>
                </div>
              );
            })
          ) : (
            <p className="px-2 py-3 text-sm text-muted-foreground">No matching records.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
