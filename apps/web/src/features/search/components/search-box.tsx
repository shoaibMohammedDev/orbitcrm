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
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
      />
      <input
        aria-label="Search CRM records"
        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none"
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
          }
        }}
        placeholder="Search leads, companies, deals…"
        ref={inputRef}
        type="search"
        value={query}
      />
      {/* Results are exposed as a listbox of options; Escape dismisses the popover and blurs the search input. */}
      {open && query.trim().length >= 2 ? (
        <div
          aria-label="Search results"
          className="absolute top-full right-0 left-0 z-50 mt-2 max-h-96 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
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
                    <p className="px-2 pt-2 pb-1 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                      {section}s
                    </p>
                  ) : null}
                  <Link
                    className="block rounded-lg px-2 py-2 hover:bg-slate-50"
                    href={`/${path}?q=${encodeURIComponent(query.trim())}`}
                    onClick={() => setOpen(false)}
                    role="option"
                  >
                    <span className="block truncate text-sm font-medium text-slate-900">
                      {result.title}
                    </span>
                    <span className="block truncate text-xs text-slate-500">{result.subtitle}</span>
                  </Link>
                </div>
              );
            })
          ) : (
            <p className="px-2 py-3 text-sm text-slate-500">No matching records.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
