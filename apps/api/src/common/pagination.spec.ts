import { boundedTake, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "./pagination";

describe("boundedTake", () => {
  it("defaults to DEFAULT_PAGE_SIZE for missing or invalid values", () => {
    expect(DEFAULT_PAGE_SIZE).toBe(100);
    expect(boundedTake()).toBe(DEFAULT_PAGE_SIZE);
    expect(boundedTake(undefined)).toBe(DEFAULT_PAGE_SIZE);
    expect(boundedTake(Number.NaN)).toBe(DEFAULT_PAGE_SIZE);
    expect(boundedTake(Number.POSITIVE_INFINITY)).toBe(DEFAULT_PAGE_SIZE);
    expect(boundedTake(Number.NEGATIVE_INFINITY)).toBe(DEFAULT_PAGE_SIZE);
  });

  it("clamps values into [1, MAX_PAGE_SIZE]", () => {
    expect(MAX_PAGE_SIZE).toBe(500);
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
