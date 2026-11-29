export const DEFAULT_PAGE_SIZE = 100;
export const MAX_PAGE_SIZE = 500;

export function boundedTake(take?: number): number {
  if (typeof take !== "number" || !Number.isFinite(take)) {
    return DEFAULT_PAGE_SIZE;
  }
  return Math.min(Math.max(Math.trunc(take), 1), MAX_PAGE_SIZE);
}
