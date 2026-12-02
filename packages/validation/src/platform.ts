import {
  ACTIVITY_TYPES,
  AUDIT_CLASSIFICATIONS,
  CUSTOM_FIELD_TYPES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from "@orbitcrm/contracts";
import type { CustomFieldType } from "@orbitcrm/contracts";
import { z } from "zod";

import { crmEntityTypeSchema, paginationSchema, uuidSchema as uuid } from "./common";

const subject = z.string().trim().min(1).max(200);

export const createActivitySchema = z.object({
  companyId: uuid.optional(),
  contactId: uuid.optional(),
  dealId: uuid.optional(),
  description: z.string().trim().max(4000).optional(),
  subject,
  type: z.enum(ACTIVITY_TYPES),
});

export const updateActivitySchema = z.object({
  description: z.string().trim().max(4000).nullable().optional(),
  subject: subject.optional(),
  type: z.enum(ACTIVITY_TYPES).optional(),
});

export const createTaskSchema = z.object({
  assigneeId: uuid.optional(),
  description: z.string().trim().max(4000).optional(),
  dueAt: z.string().datetime().optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  title: subject,
});

export const updateTaskSchema = z.object({
  assigneeId: uuid.nullable().optional(),
  description: z.string().trim().max(4000).nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  title: subject.optional(),
});

export const createTeamSchema = z.object({
  description: z.string().trim().max(2000).optional(),
  name: z.string().trim().min(1).max(120),
});

const localeSchema = z
  .string()
  .trim()
  .max(16)
  .refine((value) => Intl.DateTimeFormat.supportedLocalesOf([value]).length > 0, {
    message: "Unsupported locale",
  });

const timezoneSchema = z
  .string()
  .trim()
  .max(64)
  .refine(
    (value) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: value });
        return true;
      } catch {
        return false;
      }
    },
    { message: "Unsupported time zone" },
  );

export const updateUserPreferenceSchema = z.object({
  emailNotifications: z.boolean().optional(),
  locale: localeSchema.nullable().optional(),
  timezone: timezoneSchema.nullable().optional(),
});

export const customFieldEntityTypeSchema = z.enum(["lead", "company", "contact", "deal"]);
export type CustomFieldEntityType = z.infer<typeof customFieldEntityTypeSchema>;

const customFieldOptionSchema = z.string().trim().min(1).max(120);

export const customFieldOptionsSchema = z
  .array(customFieldOptionSchema)
  .max(100)
  .refine((values) => new Set(values).size === values.length, {
    message: "Options must be unique",
  });

export function isSelectableCustomFieldType(type: CustomFieldType): boolean {
  return type === "SELECT" || type === "MULTI_SELECT";
}

export const createCustomFieldSchema = z
  .object({
    entityType: customFieldEntityTypeSchema,
    key: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .regex(/^[a-zA-Z0-9_]+$/),
    label: z.string().trim().min(1).max(120),
    options: customFieldOptionsSchema.nullable().optional(),
    required: z.boolean().optional(),
    type: z.enum(CUSTOM_FIELD_TYPES),
  })
  .superRefine((value, context) => {
    if (
      value.options !== undefined &&
      value.options !== null &&
      value.options.length > 0 &&
      !isSelectableCustomFieldType(value.type)
    ) {
      context.addIssue({
        code: "custom",
        message: "Options are only supported for select field types",
        path: ["options"],
      });
    }
  });

export const updateCustomFieldSchema = z.object({
  archived: z.boolean().optional(),
  label: z.string().trim().min(1).max(120).optional(),
  options: customFieldOptionsSchema.nullable().optional(),
  position: z.number().int().min(0).optional(),
  required: z.boolean().optional(),
});

export const customFieldListQuerySchema = z.object({
  entityType: customFieldEntityTypeSchema.optional(),
});

export const customFieldValueParamsSchema = z.object({
  entityId: uuid,
  entityType: customFieldEntityTypeSchema,
});

export const customFieldUpsertParamsSchema = z.object({
  definitionId: uuid,
  entityId: uuid,
  entityType: customFieldEntityTypeSchema,
});

export const upsertCustomFieldValueSchema = z
  .object({ value: z.unknown() })
  .strict()
  .refine((value) => Object.hasOwn(value, "value"), {
    message: "value is required",
    path: ["value"],
  });

function configuredOptions(options: unknown): string[] {
  const parsed = customFieldOptionsSchema.safeParse(options);
  return parsed.success ? parsed.data : [];
}

function isValidCalendarDate(value: string): boolean {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 0));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === (month ?? 1) - 1 &&
    date.getUTCDate() === day
  );
}

export function customFieldValueSchema(
  type: CustomFieldType,
  options?: unknown,
): z.ZodType<unknown> {
  const allowed = configuredOptions(options);
  const selectValue = z
    .string()
    .max(120)
    .refine((value) => allowed.length === 0 || allowed.includes(value), {
      message: "Value is not one of the configured options",
    });
  const multiSelectValue = z
    .array(z.string().max(120))
    .max(100)
    .refine((values) => new Set(values).size === values.length, {
      message: "Values must be unique",
    })
    .refine((values) => allowed.length === 0 || values.every((value) => allowed.includes(value)), {
      message: "Value is not one of the configured options",
    });

  switch (type) {
    case "TEXT":
      return z.string().max(2_000).nullable();
    case "TEXTAREA":
      return z.string().max(10_000).nullable();
    case "NUMBER":
      return z.number().int().min(Number.MIN_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER).nullable();
    case "DECIMAL":
      return z
        .union([z.number().finite(), z.string().regex(/^-?\d{1,18}(\.\d{1,2})?$/)])
        .nullable();
    case "BOOLEAN":
      return z.boolean().nullable();
    case "DATE":
      return z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .refine(isValidCalendarDate, { message: "Invalid calendar date" })
        .nullable();
    case "DATETIME":
      return z.string().datetime().nullable();
    case "SELECT":
      return selectValue.nullable();
    case "MULTI_SELECT":
      return multiSelectValue.nullable();
    default:
      return z.never().nullable();
  }
}

export function parseCustomFieldValue(type: CustomFieldType, options: unknown, value: unknown) {
  return customFieldValueSchema(type, options).safeParse(value);
}

export const createIntegrationSchema = z.object({
  name: z.string().trim().min(1).max(120),
  token: z.string().trim().max(2048).optional(),
  webhookUrl: z.string().trim().url().max(2048),
});

export const mergeRequestSchema = z.object({
  entityType: crmEntityTypeSchema,
  primaryId: uuid,
  secondaryId: uuid,
});

export const duplicateCandidatesQuerySchema = z.object({
  entityType: crmEntityTypeSchema.default("lead"),
});

export const searchQuerySchema = z.object({
  q: z.string().trim().min(2).max(100),
});

export type SearchQueryInput = z.infer<typeof searchQuerySchema>;

export const REPORT_IDS = [
  "leads",
  "companies",
  "contacts",
  "deals",
  "pipeline",
  "activities",
  "tasks",
] as const;

export const reportIdSchema = z.enum(REPORT_IDS);

export const importRequestSchema = z.object({
  commit: z.boolean().optional(),
  csv: z.string().min(1).max(2_000_000),
  entityType: crmEntityTypeSchema,
  fileName: z.string().trim().min(1).max(255),
});

export type ImportRequestInput = z.infer<typeof importRequestSchema>;

export const webhookTestSchema = z
  .object({
    event: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

export const auditQuerySchema = paginationSchema.extend({
  action: z.string().trim().max(120).optional(),
  classification: z.enum(AUDIT_CLASSIFICATIONS).optional(),
  resourceType: z.string().trim().max(64).optional(),
});
