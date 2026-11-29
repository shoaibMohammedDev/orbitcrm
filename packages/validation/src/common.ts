import { z } from "zod";

// Query parameters arrive as strings and are coerced to integers; page size is capped to bound
// response size.
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type PaginationInput = z.infer<typeof paginationSchema>;

export const listQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(200).optional(),
  sort: z.string().trim().max(64).optional(),
  status: z.string().trim().max(64).optional(),
});

export type ListQueryInput = z.infer<typeof listQuerySchema>;

export const csvExportQuerySchema = listQuerySchema.omit({ page: true, pageSize: true });

export type CsvExportQueryInput = z.infer<typeof csvExportQuerySchema>;
