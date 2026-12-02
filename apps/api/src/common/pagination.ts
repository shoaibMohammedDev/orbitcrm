import type { PaginatedResponse } from "@orbitcrm/contracts";
import { DEFAULT_PAGE_SIZE, MAX_PAGE, MAX_PAGE_SIZE } from "@orbitcrm/validation";

export { DEFAULT_PAGE_SIZE, MAX_PAGE, MAX_PAGE_SIZE };

export function boundedTake(take?: number): number {
  if (typeof take !== "number" || !Number.isFinite(take)) {
    return DEFAULT_PAGE_SIZE;
  }
  return Math.min(Math.max(Math.trunc(take), 1), MAX_PAGE_SIZE);
}

export interface ResolvedPagination {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
}

export function resolvePagination(
  query: { page?: number; pageSize?: number } = {},
): ResolvedPagination {
  const page =
    typeof query.page === "number" && Number.isInteger(query.page) && query.page >= 1
      ? Math.min(query.page, MAX_PAGE)
      : 1;
  const pageSize = boundedTake(query.pageSize);
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

export function pageResponse<T>(
  items: T[],
  total: number,
  page: number,
  pageSize: number,
): PaginatedResponse<T> {
  return { items, page, pageSize, total };
}

export interface SortSelection<TField extends string = string> {
  field: TField;
  direction: "asc" | "desc";
}

export function parseSort<TField extends string>(
  input: string | undefined,
  allowed: readonly TField[],
  fallback: SortSelection<TField>,
): SortSelection<TField> {
  if (!input || !input.trim()) {
    return fallback;
  }

  const raw = input.trim();
  const descendingPrefix = raw.startsWith("-");
  const [rawField = "", rawDirection] = raw.replace(/^-/, "").split(":");
  const field = rawField as TField;

  if (!allowed.includes(field)) {
    return fallback;
  }

  const direction =
    rawDirection === "asc" || rawDirection === "desc"
      ? rawDirection
      : descendingPrefix
        ? "desc"
        : "asc";

  return { direction, field };
}
