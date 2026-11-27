/*
 * Tenant isolation is enforced in application code, not by the database. These helpers are
 * the single point where a workspace scope is attached to a Prisma filter or create payload.
 * Callers must apply them deliberately: there is no global query guard and no row-level
 * security. See ADR 0002 in docs/10-decisions.
 */

/**
 * Merges a caller-supplied filter with the active workspace.
 *
 * @remarks The workspace condition is applied last, so a caller cannot override it through
 * the supplied filter.
 */
export function scopedWhere<T extends Record<string, unknown>>(
  workspaceId: string,
  where?: T,
): T & { workspaceId: string } {
  return { ...(where ?? {}), workspaceId } as T & { workspaceId: string };
}

/**
 * Attaches the active workspace to a Prisma create payload.
 *
 * @remarks Any workspace identifier supplied by the caller is replaced by the active one.
 */
export function scopedCreate<T extends Record<string, unknown>>(
  workspaceId: string,
  data: T,
): T & { workspaceId: string } {
  return { ...data, workspaceId } as T & { workspaceId: string };
}
