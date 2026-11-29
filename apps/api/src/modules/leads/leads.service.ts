import { HttpException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type {
  BulkActionInput,
  BulkActionResult,
  CompanyDto,
  ContactDto,
  ConvertLeadInput,
  CreateLeadInput,
  CrmListQuery,
  DealDto,
  LeadConversionResult,
  LeadDto,
  PaginatedResponse,
  UpdateLeadInput,
} from "@orbitcrm/contracts";
import {
  DealStatus,
  LeadStatus,
  Prisma,
  type Company,
  type Contact,
  type Deal,
  type Lead,
} from "@orbitcrm/database";

import { AuditService } from "../../common/audit/audit.service";
import { pageResponse, parseSort, resolvePagination } from "../../common/pagination";
import { WorkspaceRelationChecks } from "../../common/tenancy/workspace-relation-checks";
import { PrismaService } from "../../infrastructure/database/prisma.service";
import { scopedCreate, scopedWhere } from "../../infrastructure/database/workspace-scope";
import { NotificationsService } from "../notifications/notifications.service";
import { PipelinesService } from "../pipelines/pipelines.service";
import { toCsv, type CsvValue } from "../reports/csv";

const LEAD_SORT_FIELDS = ["name", "email", "status", "source", "createdAt", "updatedAt"] as const;

@Injectable()
export class LeadsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(PipelinesService) private readonly pipelines: PipelinesService,
    @Inject(WorkspaceRelationChecks) private readonly relations: WorkspaceRelationChecks,
  ) {}

  async list(
    workspaceId: string,
    query: CrmListQuery = {},
  ): Promise<PaginatedResponse<LeadDto>> {
    const { page, pageSize, skip, take } = resolvePagination(query);
    const where = this.whereFor(workspaceId, query);
    const sort = parseSort(query.sort, LEAD_SORT_FIELDS, {
      direction: "desc",
      field: "createdAt",
    });
    const orderBy = { [sort.field]: sort.direction } as Prisma.LeadOrderByWithRelationInput;

    const [records, total] = await Promise.all([
      this.prisma.lead.findMany({ orderBy, skip, take, where }),
      this.prisma.lead.count({ where }),
    ]);

    return pageResponse(records.map(toLeadDto), total, page, pageSize);
  }

  async get(workspaceId: string, id: string): Promise<LeadDto> {
    const record = await this.prisma.lead.findFirst({
      where: scopedWhere(workspaceId, { id }),
    });

    if (!record) {
      throw new NotFoundException("Lead not found");
    }

    return toLeadDto(record);
  }

  async create(
    workspaceId: string,
    userId: string,
    input: CreateLeadInput,
  ): Promise<LeadDto> {
    const record = await this.prisma.lead.create({
      data: scopedCreate(workspaceId, {
        createdById: userId,
        email: input.email,
        name: input.name,
        ownerId: userId,
        phone: input.phone ?? null,
        source: input.source ?? null,
      }),
    });

    await this.audit.emit({
      action: "lead.created",
      actorId: userId,
      classification: "BUSINESS",
      metadata: { name: record.name },
      resourceId: record.id,
      resourceType: "lead",
      workspaceId,
    });

    return toLeadDto(record);
  }

  async update(
    workspaceId: string,
    id: string,
    userId: string,
    input: UpdateLeadInput,
  ): Promise<LeadDto> {
    const existing = await this.prisma.lead.findFirst({
      where: scopedWhere(workspaceId, { id }),
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException("Lead not found");
    }

    const record = await this.prisma.lead.update({
      data: {
        ...(input.email != null ? { email: input.email } : {}),
        ...(input.name != null ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.source !== undefined ? { source: input.source } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
      where: { id },
    });

    await this.audit.emit({
      action: "lead.updated",
      actorId: userId,
      classification: "BUSINESS",
      resourceId: id,
      resourceType: "lead",
      workspaceId,
    });

    return toLeadDto(record);
  }

  async assignOwner(
    workspaceId: string,
    id: string,
    userId: string,
    ownerId: string | null,
  ): Promise<LeadDto> {
    const existing = await this.prisma.lead.findFirst({
      where: scopedWhere(workspaceId, { id }),
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException("Lead not found");
    }

    await this.relations.assertAll(workspaceId, { user: ownerId });

    const record = await this.prisma.lead.update({
      data: { ownerId },
      where: { id },
    });

    await this.audit.emit({
      action: "lead.owner.assigned",
      actorId: userId,
      classification: "BUSINESS",
      metadata: { ownerId },
      resourceId: id,
      resourceType: "lead",
      workspaceId,
    });

    return toLeadDto(record);
  }

  async bulk(
    workspaceId: string,
    userId: string,
    input: BulkActionInput,
  ): Promise<BulkActionResult> {
    const scopedIds = await this.prisma.lead.findMany({
      select: { id: true },
      where: scopedWhere(workspaceId, { id: { in: input.ids } }),
    });
    const ids = scopedIds.map((lead) => lead.id);

    if (input.action === "assign") {
      await this.relations.assertAll(workspaceId, { user: input.ownerId });
    }

    if (input.action === "delete") {
      await this.prisma.lead.deleteMany({
        where: scopedWhere(workspaceId, { id: { in: ids } }),
      });
    } else {
      const data =
        input.action === "archive"
          ? { status: LeadStatus.UNQUALIFIED }
          : { ownerId: input.ownerId ?? null };
      await this.prisma.lead.updateMany({
        data,
        where: scopedWhere(workspaceId, { id: { in: ids } }),
      });
    }

    await Promise.all(
      ids.map((id) =>
        this.audit.emit({
          action: `lead.bulk.${input.action}`,
          actorId: userId,
          classification: "BUSINESS",
          metadata: { action: input.action, targetCount: ids.length },
          resourceId: id,
          resourceType: "lead",
          workspaceId,
        }),
      ),
    );

    return { action: input.action, affected: ids.length, ids };
  }

  async convert(
    workspaceId: string,
    userId: string,
    id: string,
    input: ConvertLeadInput,
  ): Promise<LeadConversionResult> {
    const lead = await this.prisma.lead.findFirst({
      where: scopedWhere(workspaceId, { id }),
    });

    if (!lead) {
      throw new NotFoundException("Lead not found");
    }

    const stageId = await this.pipelines.defaultStageId(workspaceId);

    const result = await this.prisma.$transaction(async (tx) => {
      const current = await tx.lead.findFirst({
        where: scopedWhere(workspaceId, { id }),
      });

      if (!current) {
        throw new NotFoundException("Lead not found");
      }
      if (current.status === LeadStatus.CONVERTED) {
        throw new HttpException("Lead already converted", 409);
      }

      const domain = emailDomain(current.email);
      const companyName = (input.companyName?.trim() || titleFromDomain(domain)).slice(0, 200);
      const existingCompany = await tx.company.findFirst({
        where: scopedWhere(workspaceId, {
          OR: [
            { domain: { equals: domain, mode: "insensitive" as const } },
            { name: { equals: companyName, mode: "insensitive" as const } },
          ],
        }),
      });

      const company =
        existingCompany ??
        (await tx.company.create({
          data: scopedCreate(workspaceId, {
            createdById: userId,
            domain,
            name: companyName,
            phone: null,
          }),
        }));

      const contact = await tx.contact.create({
        data: scopedCreate(workspaceId, {
          companyId: company.id,
          createdById: userId,
          email: current.email,
          name: current.name,
          phone: current.phone,
        }),
      });

      const deal = await tx.deal.create({
        data: scopedCreate(workspaceId, {
          amount: new Prisma.Decimal(input.amount ?? "0"),
          companyId: company.id,
          createdById: userId,
          currency: input.currency ?? "USD",
          ownerId: current.ownerId ?? userId,
          stageId,
          status: DealStatus.OPEN,
          title: (input.dealTitle ?? `${current.name} - ${companyName}`).slice(0, 200),
        }),
      });

      const convertedLead = await tx.lead.update({
        data: { status: LeadStatus.CONVERTED },
        where: { id },
      });

      return { company, contact, deal, lead: convertedLead };
    });

    await this.audit.emit({
      action: "lead.converted",
      actorId: userId,
      classification: "BUSINESS",
      metadata: {
        companyId: result.company.id,
        contactId: result.contact.id,
        dealId: result.deal.id,
      },
      resourceId: id,
      resourceType: "lead",
      workspaceId,
    });

    await this.notifications.create({
      body: `${result.lead.name} was converted into a contact and deal.`,
      resourceId: id,
      resourceType: "lead",
      title: "Lead converted",
      type: "SUCCESS",
      userId: result.lead.ownerId ?? userId,
      workspaceId,
    });

    return {
      company: toCompanyDto(result.company),
      contact: toContactDto(result.contact),
      deal: toDealDto(result.deal),
      lead: toLeadDto(result.lead),
    };
  }

  async exportCsv(workspaceId: string, query: CrmListQuery): Promise<string> {
    const records = await this.prisma.lead.findMany({
      orderBy: { createdAt: "desc" },
      where: this.whereFor(workspaceId, query),
    });
    const rows: CsvValue[][] = records.map((lead) => [
      lead.id,
      lead.name,
      lead.email,
      lead.phone,
      lead.status,
      lead.source,
      lead.ownerId,
      lead.createdAt.toISOString(),
    ]);
    return toCsv(["Id", "Name", "Email", "Phone", "Status", "Source", "OwnerId", "CreatedAt"], rows);
  }

  private whereFor(workspaceId: string, query: CrmListQuery): Prisma.LeadWhereInput {
    const q = query.q?.trim();
    return scopedWhere(workspaceId, {
      ...(query.status ? { status: query.status as LeadStatus } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { email: { contains: q, mode: "insensitive" as const } },
              { phone: { contains: q, mode: "insensitive" as const } },
              { source: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    });
  }
}

function emailDomain(email: string): string {
  const at = email.lastIndexOf("@");
  const raw = (at >= 0 ? email.slice(at + 1) : email).trim().toLowerCase();
  return raw.replace(/^www\./, "").replace(/\.$/, "") || "unknown.local";
}

function titleFromDomain(domain: string): string {
  const label = domain.split(".")[0] ?? domain;
  return label
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase())
    .slice(0, 200);
}

function toLeadDto(record: Lead): LeadDto {
  return {
    createdAt: record.createdAt.toISOString(),
    createdById: record.createdById,
    email: record.email,
    id: record.id,
    name: record.name,
    ownerId: record.ownerId,
    phone: record.phone,
    source: record.source,
    status: record.status,
    updatedAt: record.updatedAt.toISOString(),
    workspaceId: record.workspaceId,
  };
}

function toCompanyDto(record: Company): CompanyDto {
  return {
    createdAt: record.createdAt.toISOString(),
    createdById: record.createdById,
    domain: record.domain,
    id: record.id,
    name: record.name,
    phone: record.phone,
    updatedAt: record.updatedAt.toISOString(),
    workspaceId: record.workspaceId,
  };
}

function toContactDto(record: Contact): ContactDto {
  return {
    companyId: record.companyId,
    createdAt: record.createdAt.toISOString(),
    createdById: record.createdById,
    email: record.email,
    id: record.id,
    name: record.name,
    phone: record.phone,
    updatedAt: record.updatedAt.toISOString(),
    workspaceId: record.workspaceId,
  };
}

function toDealDto(record: Deal): DealDto {
  return {
    amount: record.amount.toFixed(2),
    companyId: record.companyId,
    createdAt: record.createdAt.toISOString(),
    createdById: record.createdById,
    currency: record.currency,
    id: record.id,
    ownerId: record.ownerId,
    stageId: record.stageId,
    status: record.status,
    title: record.title,
    updatedAt: record.updatedAt.toISOString(),
    workspaceId: record.workspaceId,
  };
}
