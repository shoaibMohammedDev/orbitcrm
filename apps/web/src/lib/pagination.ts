import type { PaginatedResponse } from "@orbitcrm/contracts";

import { API_BASE_URL } from "./api-base-url";

export const DEFAULT_PAGE_SIZE = 20;

export type ListQuery = {
  page?: number | undefined;
  pageSize?: number | undefined;
  q?: string | undefined;
  sort?: string | undefined;
  status?: string | undefined;
};

export function listQuery(params: ListQuery): string {
  const search = new URLSearchParams();

  if (params.page) search.set("page", String(params.page));
  if (params.pageSize) search.set("pageSize", String(params.pageSize));
  if (params.q?.trim()) search.set("q", params.q.trim());
  if (params.status) search.set("status", params.status);
  if (params.sort) search.set("sort", params.sort);

  const serialized = search.toString();
  return serialized ? `?${serialized}` : "";
}

export function normalizePaginated<T>(
  data: unknown,
  pageSize: number = DEFAULT_PAGE_SIZE,
): PaginatedResponse<T> {
  if (Array.isArray(data)) {
    return { items: data as T[], page: 1, pageSize, total: data.length };
  }

  if (data && typeof data === "object" && Array.isArray((data as { items?: unknown }).items)) {
    const value = data as {
      items: T[];
      page?: number;
      pageSize?: number;
      total?: number;
    };
    return {
      items: value.items,
      page: value.page ?? 1,
      pageSize: value.pageSize ?? pageSize,
      total: value.total ?? value.items.length,
    };
  }

  return { items: [], page: 1, pageSize, total: 0 };
}

export async function fetchList<T>(
  path: string,
  params: ListQuery = {},
  options: { signal?: AbortSignal | undefined } = {},
): Promise<PaginatedResponse<T>> {
  const response = await fetch(`${API_BASE_URL}${path}${listQuery(params)}`, {
    credentials: "include",
    signal: options.signal ?? null,
  });

  if (!response.ok) {
    throw new Error(`Could not load ${path}`);
  }

  return normalizePaginated<T>(await response.json(), params.pageSize);
}

export function syncListParams(params: ListQuery): void {
  if (typeof window === "undefined") {
    return;
  }

  const url = new URL(window.location.href);
  const values: Record<string, string | undefined> = {
    page: params.page && params.page > 1 ? String(params.page) : undefined,
    pageSize:
      params.pageSize && params.pageSize !== DEFAULT_PAGE_SIZE
        ? String(params.pageSize)
        : undefined,
    q: params.q?.trim() || undefined,
    sort: params.sort || undefined,
    status: params.status || undefined,
  };

  for (const [key, value] of Object.entries(values)) {
    if (value) {
      url.searchParams.set(key, value);
    } else {
      url.searchParams.delete(key);
    }
  }

  window.history.replaceState(window.history.state, "", url);
}
