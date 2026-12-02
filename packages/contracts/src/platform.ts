export const ACTIVITY_TYPES = ["CALL", "EMAIL", "MEETING", "NOTE", "TASK"] as const;
export const TASK_STATUSES = ["TODO", "IN_PROGRESS", "DONE"] as const;
export const TASK_PRIORITIES = ["LOW", "MEDIUM", "HIGH"] as const;
export const NOTIFICATION_TYPES = ["INFO", "SUCCESS", "WARNING"] as const;
export const AUDIT_CLASSIFICATIONS = ["BUSINESS", "SECURITY", "ADMINISTRATIVE"] as const;
export const CUSTOM_FIELD_TYPES = [
  "TEXT",
  "TEXTAREA",
  "NUMBER",
  "DECIMAL",
  "BOOLEAN",
  "DATE",
  "DATETIME",
  "SELECT",
  "MULTI_SELECT",
] as const;
export const INTEGRATION_STATUSES = ["ACTIVE", "INACTIVE", "ERROR"] as const;
export const IMPORT_STATUSES = ["PENDING", "PROCESSING", "COMPLETED", "FAILED"] as const;
export const WEBHOOK_DELIVERY_STATUSES = ["PENDING", "DELIVERED", "FAILED"] as const;

export type ActivityType = (typeof ACTIVITY_TYPES)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
export type AuditClassification = (typeof AUDIT_CLASSIFICATIONS)[number];
export type CustomFieldType = (typeof CUSTOM_FIELD_TYPES)[number];
export type IntegrationStatus = (typeof INTEGRATION_STATUSES)[number];
export type ImportStatus = (typeof IMPORT_STATUSES)[number];
export type WebhookDeliveryStatus = (typeof WEBHOOK_DELIVERY_STATUSES)[number];

export interface ActivityDto {
  companyId: string | null;
  contactId: string | null;
  createdAt: string;
  createdById: string;
  dealId: string | null;
  description: string | null;
  id: string;
  ownerId: string;
  subject: string;
  type: ActivityType;
  updatedAt: string;
  workspaceId: string;
}

export interface CreateActivityInput {
  companyId?: string | undefined;
  contactId?: string | undefined;
  dealId?: string | undefined;
  description?: string | undefined;
  subject: string;
  type: ActivityType;
}

export interface UpdateActivityInput {
  description?: string | null | undefined;
  subject?: string | null | undefined;
  type?: ActivityType | undefined;
}

export interface TaskDto {
  assigneeId: string | null;
  completedAt: string | null;
  createdAt: string;
  createdById: string;
  description: string | null;
  dueAt: string | null;
  id: string;
  priority: TaskPriority;
  status: TaskStatus;
  title: string;
  updatedAt: string;
  workspaceId: string;
}

export interface CreateTaskInput {
  assigneeId?: string | undefined;
  description?: string | undefined;
  dueAt?: string | undefined;
  priority?: TaskPriority | undefined;
  title: string;
}

export interface UpdateTaskInput {
  assigneeId?: string | null | undefined;
  description?: string | null | undefined;
  dueAt?: string | null | undefined;
  priority?: TaskPriority | undefined;
  status?: TaskStatus | undefined;
  title?: string | null | undefined;
}

export interface NotificationDto {
  body: string | null;
  createdAt: string;
  id: string;
  readAt: string | null;
  resourceId: string | null;
  resourceType: string | null;
  title: string;
  type: NotificationType;
  workspaceId: string;
}

export interface AuditEventPageDto {
  items: AuditEventDto[];
  page: number;
  pageSize: number;
  total: number;
}

export interface AuditEventDto {
  action: string;
  actorId: string;
  classification: AuditClassification;
  correlationId: string | null;
  createdAt: string;
  id: string;
  metadata: unknown;
  resourceId: string | null;
  resourceType: string;
  workspaceId: string;
}

export interface TeamDto {
  createdAt: string;
  description: string | null;
  id: string;
  memberCount: number;
  name: string;
  workspaceId: string;
}

export interface TeamMemberDto {
  isLead: boolean;
  joinedAt: string;
  name: string | null;
  userId: string;
}

export interface CreateTeamInput {
  description?: string | undefined;
  name: string;
}

export interface UserPreferenceDto {
  emailNotifications: boolean;
  locale: string | null;
  timezone: string | null;
}

export interface UpdateUserPreferenceInput {
  emailNotifications?: boolean | undefined;
  locale?: string | null | undefined;
  timezone?: string | null | undefined;
}

export interface CustomFieldDefinitionDto {
  archived: boolean;
  entityType: string;
  id: string;
  key: string;
  label: string;
  options: unknown;
  position: number;
  required: boolean;
  type: CustomFieldType;
}

export interface CreateCustomFieldInput {
  entityType: string;
  key: string;
  label: string;
  options?: unknown | undefined;
  required?: boolean | undefined;
  type: CustomFieldType;
}

export interface UpdateCustomFieldInput {
  archived?: boolean | undefined;
  label?: string | null | undefined;
  options?: unknown | undefined;
  position?: number | undefined;
  required?: boolean | undefined;
}

export interface CustomFieldValueDto {
  definitionId: string;
  entityId: string;
  entityType: string;
  id: string;
  value: unknown;
}

/**
 * Payload for upserting a custom field value.
 *
 * @remarks The value's identity (definition, entity type, and entity id) comes from the route.
 */
export interface UpsertCustomFieldValueInput {
  value: unknown;
}

export interface IntegrationDto {
  createdAt: string;
  id: string;
  name: string;
  status: IntegrationStatus;
  webhookUrl: string;
}

export interface CreateIntegrationInput {
  name: string;
  // Write-only secret: stored as ciphertext and never returned in responses.
  token?: string | undefined;
  webhookUrl: string;
}

export interface WebhookDeliveryDto {
  createdAt: string;
  error: string | null;
  event: string;
  id: string;
  responseCode: number | null;
  status: WebhookDeliveryStatus;
}

export interface ImportJobDto {
  createdAt: string;
  entityType: string;
  errorReport: unknown;
  fileName: string;
  id: string;
  processedRows: number;
  status: ImportStatus;
  totalRows: number;
}

export interface ReportRow {
  label: string;
  value: string;
}

export interface ReportResult {
  generatedAt: string;
  rows: ReportRow[];
  title: string;
  workspaceId: string;
}

export const SEARCH_ENTITY_TYPES = ["lead", "company", "contact", "deal"] as const;

export type SearchEntityType = (typeof SEARCH_ENTITY_TYPES)[number];

export interface SearchResultItem {
  entityType: SearchEntityType;
  id: string;
  subtitle: string;
  title: string;
}

export interface SearchResponse {
  query: string;
  results: SearchResultItem[];
}

export interface DuplicateCandidateDto {
  entityType: string;
  matchedOn: string;
  recordId: string;
  summary: string;
}

export interface MergeRequestInput {
  entityType: string;
  primaryId: string;
  secondaryId: string;
}
