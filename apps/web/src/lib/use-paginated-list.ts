"use client";

import { useEffect, useState } from "react";

import type { PaginatedResponse } from "@orbitcrm/contracts";

import { DEFAULT_PAGE_SIZE, fetchList, syncListParams } from "./pagination";

type UsePaginatedListOptions = {
  initialPage?: number | undefined;
  initialQ?: string | undefined;
  initialSort?: string | undefined;
  initialStatus?: string | undefined;
  pageSize?: number | undefined;
};

export function usePaginatedList<T>(path: string, options: UsePaginatedListOptions = {}) {
  const pageSize = options.pageSize ?? DEFAULT_PAGE_SIZE;
  const [q, setQ] = useState(options.initialQ ?? "");
  const [status, setStatus] = useState(options.initialStatus ?? "");
  const [sort, setSort] = useState(options.initialSort ?? "");
  const [page, setPage] = useState(options.initialPage ?? 1);
  const [term, setTerm] = useState(options.initialQ ?? "");
  const [data, setData] = useState<PaginatedResponse<T>>({
    items: [],
    page: 1,
    pageSize,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setTerm(q), 250);
    return () => clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    let active = true;
    setLoading(true);

    void (async () => {
      try {
        const result = await fetchList<T>(path, { page, pageSize, q: term, sort, status });
        if (active) {
          setData(result);
          setError(null);
        }
      } catch {
        if (active) {
          setError("Could not load records. Refresh the page to try again.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [page, pageSize, path, revision, sort, status, term]);

  useEffect(() => {
    syncListParams({ page, pageSize, q: term, sort, status });
  }, [page, pageSize, sort, status, term]);

  // Browser back/forward restores the URL, but replaceState does not update React state for us.
  useEffect(() => {
    function onPopState() {
      const params = new URLSearchParams(window.location.search);
      setPage(Number(params.get("page") ?? "1") || 1);
      setQ(params.get("q") ?? "");
      setSort(params.get("sort") ?? "");
      setStatus(params.get("status") ?? "");
    }

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  return {
    data,
    error,
    items: data.items,
    loading,
    page,
    q,
    refresh: () => setRevision((value) => value + 1),
    retry: () => setRevision((value) => value + 1),
    setPage,
    setQ,
    setSort,
    setStatus,
    sort,
    status,
    total: data.total,
    totalPages: Math.max(1, Math.ceil(data.total / pageSize)),
  };
}
