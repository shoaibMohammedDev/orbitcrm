import { DEAL_STATUSES, LEAD_STATUSES, TASK_STATUSES } from "@orbitcrm/contracts";
import { z } from "zod";

import { listQuerySchema } from "./common";

const nameSchema = z.string().trim().min(1).max(200);
const emailSchema = z.string().trim().toLowerCase().email().max(320);
const phoneSchema = z.string().trim().max(50);
const uuidSchema = z.string().uuid();
// Kept as a string to preserve Decimal(18,2) precision: up to 16 integer and 2 fractional digits.
const amountSchema = z.string().regex(/^\d{1,16}(\.\d{1,2})?$/);
// Normalized to uppercase so the stored Varchar(3) code follows ISO 4217 casing.
const currencySchema = z
  .string()
  .trim()
  .length(3)
  .transform((value) => value.toUpperCase());

export const createLeadSchema = z.object({
  email: emailSchema,
  name: nameSchema,
  phone: phoneSchema.optional(),
  source: z.string().trim().max(120).optional(),
});

export type CreateLeadSchemaInput = z.infer<typeof createLeadSchema>;

export const updateLeadSchema = z.object({
  email: emailSchema.optional(),
  name: nameSchema.optional(),
  phone: phoneSchema.nullable().optional(),
  source: z.string().trim().max(120).nullable().optional(),
  status: z.enum(LEAD_STATUSES).optional(),
});

export type UpdateLeadSchemaInput = z.infer<typeof updateLeadSchema>;

export const createCompanySchema = z.object({
  domain: z.string().trim().max(255).optional(),
  name: nameSchema,
  phone: phoneSchema.optional(),
});

export type CreateCompanySchemaInput = z.infer<typeof createCompanySchema>;

export const updateCompanySchema = z.object({
  domain: z.string().trim().max(255).nullable().optional(),
  name: nameSchema.optional(),
  phone: phoneSchema.nullable().optional(),
});

export type UpdateCompanySchemaInput = z.infer<typeof updateCompanySchema>;

export const createContactSchema = z.object({
  companyId: uuidSchema.optional(),
  email: emailSchema,
  name: nameSchema,
  phone: phoneSchema.optional(),
});

export type CreateContactSchemaInput = z.infer<typeof createContactSchema>;

export const updateContactSchema = z.object({
  companyId: uuidSchema.nullable().optional(),
  email: emailSchema.optional(),
  name: nameSchema.optional(),
  phone: phoneSchema.nullable().optional(),
});

export type UpdateContactSchemaInput = z.infer<typeof updateContactSchema>;

export const createPipelineSchema = z.object({
  name: z.string().trim().min(1).max(120),
});

export type CreatePipelineSchemaInput = z.infer<typeof createPipelineSchema>;

// Array order is the new stage order; positions must remain unique within the pipeline.
export const reorderStagesSchema = z.object({
  stageIds: z.array(uuidSchema).min(1),
});

export type ReorderStagesSchemaInput = z.infer<typeof reorderStagesSchema>;

export const createDealSchema = z.object({
  amount: amountSchema,
  companyId: uuidSchema.optional(),
  currency: currencySchema,
  stageId: uuidSchema.optional(),
  title: nameSchema,
});

export type CreateDealSchemaInput = z.infer<typeof createDealSchema>;

export const updateDealSchema = z.object({
  amount: amountSchema.optional(),
  companyId: uuidSchema.nullable().optional(),
  currency: currencySchema.optional(),
  stageId: uuidSchema.nullable().optional(),
  status: z.enum(DEAL_STATUSES).optional(),
  title: nameSchema.optional(),
});

export type UpdateDealSchemaInput = z.infer<typeof updateDealSchema>;

export const convertLeadSchema = z
  .object({
    amount: amountSchema.optional(),
    companyName: nameSchema.optional(),
    currency: currencySchema.optional(),
    dealTitle: nameSchema.optional(),
  })
  .strict();

export type ConvertLeadSchemaInput = z.infer<typeof convertLeadSchema>;

export const moveDealStageSchema = z.object({ stageId: uuidSchema }).strict();

export type MoveDealStageSchemaInput = z.infer<typeof moveDealStageSchema>;

export const updateOwnerSchema = z.object({ ownerId: uuidSchema.nullable() }).strict();

export type UpdateOwnerSchemaInput = z.infer<typeof updateOwnerSchema>;

export const bulkActionSchema = z
  .object({
    action: z.enum(["archive", "delete", "assign"]),
    ids: z.array(uuidSchema).min(1).max(500),
    ownerId: uuidSchema.nullable().optional(),
  })
  .strict()
  .refine((value) => value.action !== "assign" || value.ownerId !== undefined, {
    message: "ownerId is required for assign",
  });

export type BulkActionSchemaInput = z.infer<typeof bulkActionSchema>;

export const leadListQuerySchema = listQuerySchema.extend({
  status: z.enum(LEAD_STATUSES).optional(),
});

export const dealListQuerySchema = listQuerySchema.extend({
  status: z.enum(DEAL_STATUSES).optional(),
});

export const taskListQuerySchema = listQuerySchema.extend({
  status: z.enum(TASK_STATUSES).optional(),
});

export const companyListQuerySchema = listQuerySchema;
export const contactListQuerySchema = listQuerySchema;
export const activityListQuerySchema = listQuerySchema;

export const leadExportQuerySchema = leadListQuerySchema.omit({ page: true, pageSize: true });
export const dealExportQuerySchema = dealListQuerySchema.omit({ page: true, pageSize: true });
