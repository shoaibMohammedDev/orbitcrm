import {
  boundedTake,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE,
  MAX_PAGE_SIZE,
  pageResponse,
  parseSort,
  resolvePagination,
} from "./pagination";

describe("boundedTake", () => {
  it("defaults to DEFAULT_PAGE_SIZE for missing or invalid values", () => {
    expect(DEFAULT_PAGE_SIZE).toBe(20);
    expect(boundedTake()).toBe(DEFAULT_PAGE_SIZE);
    expect(boundedTake(undefined)).toBe(DEFAULT_PAGE_SIZE);
    expect(boundedTake(Number.NaN)).toBe(DEFAULT_PAGE_SIZE);
    expect(boundedTake(Number.POSITIVE_INFINITY)).toBe(DEFAULT_PAGE_SIZE);
    expect(boundedTake(Number.NEGATIVE_INFINITY)).toBe(DEFAULT_PAGE_SIZE);
  });

  it("clamps values into [1, MAX_PAGE_SIZE]", () => {
    expect(MAX_PAGE_SIZE).toBe(100);
    expect(boundedTake(0)).toBe(1);
    expect(boundedTake(-10)).toBe(1);
    expect(boundedTake(1)).toBe(1);
    expect(boundedTake(42)).toBe(42);
    expect(boundedTake(MAX_PAGE_SIZE)).toBe(MAX_PAGE_SIZE);
    expect(boundedTake(MAX_PAGE_SIZE + 1)).toBe(MAX_PAGE_SIZE);
    expect(boundedTake(1e9)).toBe(MAX_PAGE_SIZE);
  });

  it("truncates fractional values", () => {
    expect(boundedTake(2.9)).toBe(2);
  });
});

describe("resolvePagination", () => {
  it("defaults to the first page and clamps page size", () => {
    expect(resolvePagination()).toEqual({ page: 1, pageSize: 20, skip: 0, take: 20 });
    expect(resolvePagination({ page: 0, pageSize: 1000 })).toEqual({
      page: 1,
      pageSize: 100,
      skip: 0,
      take: 100,
    });
  });

  it("caps the page number to bound the database offset", () => {
    expect(resolvePagination({ page: MAX_PAGE + 1, pageSize: 100 })).toEqual({
      page: MAX_PAGE,
      pageSize: 100,
      skip: (MAX_PAGE - 1) * 100,
      take: 100,
    });
  });

  it("computes the offset from page and page size", () => {
    expect(resolvePagination({ page: 3, pageSize: 20 })).toEqual({
      page: 3,
      pageSize: 20,
      skip: 40,
      take: 20,
    });
  });
});

describe("pageResponse", () => {
  it("wraps items with pagination metadata", () => {
    expect(pageResponse(["a", "b"], 7, 2, 20)).toEqual({
      items: ["a", "b"],
      page: 2,
      pageSize: 20,
      total: 7,
    });
  });
});

describe("parseSort", () => {
  const allowed = ["name", "createdAt"] as const;

  it("uses the fallback for missing or unknown fields", () => {
    const fallback = { direction: "asc" as const, field: "name" as const };
    expect(parseSort(undefined, allowed, fallback)).toEqual(fallback);
    expect(parseSort("secret", allowed, fallback)).toEqual(fallback);
  });

  it("supports ascending and descending forms", () => {
    const fallback = { direction: "asc" as const, field: "name" as const };
    expect(parseSort("createdAt", allowed, fallback)).toEqual({
      direction: "asc",
      field: "createdAt",
    });
    expect(parseSort("-createdAt", allowed, fallback)).toEqual({
      direction: "desc",
      field: "createdAt",
    });
    expect(parseSort("createdAt:desc", allowed, fallback)).toEqual({
      direction: "desc",
      field: "createdAt",
    });
  });
});
