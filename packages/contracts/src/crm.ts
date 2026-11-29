export const LEAD_STATUSES = ["NEW", "CONTACTED", "QUALIFIED", "UNQUALIFIED", "CONVERTED"] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const DEAL_STATUSES = ["OPEN", "WON", "LOST"] as const;

export type DealStatus = (typeof DEAL_STATUSES)[number];

export interface LeadDto {
  createdAt: string;
  createdById: string;
  email: string;
  id: string;
  name: string;
  ownerId: string | null;
  phone: string | null;
  source: string | null;
  status: LeadStatus;
  updatedAt: string;
  workspaceId: string;
}

export interface CreateLeadInput {
  email: string;
  name: string;
  phone?: string | null | undefined;
  source?: string | null | undefined;
}

export interface UpdateLeadInput {
  email?: string | null | undefined;
  name?: string | null | undefined;
  phone?: string | null | undefined;
  source?: string | null | undefined;
  status?: LeadStatus | undefined;
}

export interface CompanyDto {
  createdAt: string;
  createdById: string;
  domain: string | null;
  id: string;
  name: string;
  phone: string | null;
  updatedAt: string;
  workspaceId: string;
}

export interface CreateCompanyInput {
  domain?: string | null | undefined;
  name: string;
  phone?: string | null | undefined;
}

export interface UpdateCompanyInput {
  domain?: string | null | undefined;
  name?: string | null | undefined;
  phone?: string | null | undefined;
}

export interface ContactDto {
  companyId: string | null;
  createdAt: string;
  createdById: string;
  email: string;
  id: string;
  name: string;
  phone: string | null;
  updatedAt: string;
  workspaceId: string;
}

export interface CreateContactInput {
  companyId?: string | null | undefined;
  email: string;
  name: string;
  phone?: string | null | undefined;
}

export interface UpdateContactInput {
  companyId?: string | null | undefined;
  email?: string | null | undefined;
  name?: string | null | undefined;
  phone?: string | null | undefined;
}

export interface CreatePipelineInput {
  name: string;
}

export interface PipelineStageDto {
  id: string;
  name: string;
  position: number;
}

export interface PipelineDto {
  id: string;
  isDefault: boolean;
  name: string;
  stages: PipelineStageDto[];
  workspaceId: string;
}

export interface ReorderStagesInput {
  // The array order is the new stage order; positions are unique within a pipeline.
  stageIds: string[];
}

export interface DealDto {
  companyId: string | null;
  createdAt: string;
  createdById: string;
  currency: string;
  id: string;
  ownerId: string | null;
  stageId: string | null;
  status: DealStatus;
  title: string;
  updatedAt: string;
  workspaceId: string;
  // Decimal amounts are carried as strings to preserve the precision of Decimal(18,2) storage.
  amount: string;
}

export interface CreateDealInput {
  amount: string;
  companyId?: string | null | undefined;
  currency: string;
  stageId?: string | null | undefined;
  title: string;
}

export interface UpdateDealInput {
  amount?: string | null | undefined;
  companyId?: string | null | undefined;
  currency?: string | null | undefined;
  stageId?: string | null | undefined;
  status?: DealStatus | undefined;
  title?: string | null | undefined;
}

export interface DealStageTotal {
  currency: string;
  dealCount: number;
  stageId: string;
  stageName: string;
  totalAmount: string;
}

export interface ConvertLeadInput {
  amount?: string | undefined;
  companyName?: string | undefined;
  currency?: string | undefined;
  dealTitle?: string | undefined;
}

export interface LeadConversionResult {
  company: CompanyDto;
  contact: ContactDto;
  deal: DealDto;
  lead: LeadDto;
}

export interface MoveDealStageInput {
  stageId: string;
}

export interface DealStageTransitionDto {
  actorId: string;
  createdAt: string;
  dealId: string;
  fromStageId: string | null;
  id: string;
  toStageId: string;
}

export interface UpdateOwnerInput {
  ownerId: string | null | undefined;
}

export const BULK_ACTIONS = ["archive", "delete", "assign"] as const;

export type BulkAction = (typeof BULK_ACTIONS)[number];

export interface BulkActionInput {
  action: BulkAction;
  ids: string[];
  ownerId?: string | null | undefined;
}

export interface BulkActionResult {
  action: BulkAction;
  affected: number;
  ids: string[];
}
