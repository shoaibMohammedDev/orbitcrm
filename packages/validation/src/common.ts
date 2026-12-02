import { z } from "zod";

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;
export const MAX_PAGE = 10_000;

export const uuidSchema = z.string().uuid();
export const uuidParamSchema = uuidSchema;

export const crmEntityTypeSchema = z.enum(["lead", "company", "contact"]);

export const invitationTokenSchema = z
  .string()
  .trim()
  .min(16)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);

// Query parameters arrive as strings and are coerced to integers; page size is capped to bound
// response size. The page cap also bounds the Prisma offset used for pagination.
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export type PaginationInput = z.infer<typeof paginationSchema>;

export const listQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(200).optional(),
  sort: z.string().trim().max(64).optional(),
  status: z.string().trim().max(64).optional(),
});

export type ListQueryInput = z.infer<typeof listQuerySchema>;
