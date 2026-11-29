import {
  ACTIVITY_TYPES,
  CUSTOM_FIELD_TYPES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from "@orbitcrm/contracts";
import { z } from "zod";

const uuid = z.string().uuid();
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

export const createCustomFieldSchema = z.object({
  entityType: z.string().trim().min(1).max(64),
  key: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9_]+$/),
  label: z.string().trim().min(1).max(120),
  options: z.unknown().optional(),
  required: z.boolean().optional(),
  type: z.enum(CUSTOM_FIELD_TYPES),
});

export const updateCustomFieldSchema = z.object({
  archived: z.boolean().optional(),
  label: z.string().trim().min(1).max(120).optional(),
  options: z.unknown().optional(),
  position: z.number().int().min(0).optional(),
  required: z.boolean().optional(),
});

export const createIntegrationSchema = z.object({
  name: z.string().trim().min(1).max(120),
  token: z.string().trim().max(2048).optional(),
  webhookUrl: z.string().trim().url().max(2048),
});

export const mergeRequestSchema = z.object({
  entityType: z.enum(["lead", "company", "contact"]),
  primaryId: uuid,
  secondaryId: uuid,
});

export const searchQuerySchema = z.object({
  q: z.string().trim().min(2).max(100),
});

export type SearchQueryInput = z.infer<typeof searchQuerySchema>;

export const importRequestSchema = z.object({
  commit: z.boolean().optional(),
  csv: z.string().min(1).max(2_000_000),
  entityType: z.enum(["lead", "company", "contact"]),
  fileName: z.string().trim().min(1).max(255),
});

export type ImportRequestInput = z.infer<typeof importRequestSchema>;

export const webhookTestSchema = z.object({
  event: z.string().trim().min(1).max(120).optional(),
});

export const auditQuerySchema = z.object({
  action: z.string().trim().max(120).optional(),
  classification: z.string().trim().max(32).optional(),
  resourceType: z.string().trim().max(64).optional(),
});

export const reportQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  groupBy: z.enum(["day", "week", "month"]).optional(),
  ownerId: uuid.optional(),
});
