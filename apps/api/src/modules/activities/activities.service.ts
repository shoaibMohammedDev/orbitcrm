import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type {
  ActivityDto,
  CreateActivityInput,
  CrmListQuery,
  PaginatedResponse,
  UpdateActivityInput,
} from "@orbitcrm/contracts";
import type { Activity, Prisma } from "@orbitcrm/database";

import { AuditService } from "../../common/audit/audit.service";
import { pageResponse, parseSort, resolvePagination } from "../../common/pagination";
import { WorkspaceRelationChecks } from "../../common/tenancy/workspace-relation-checks";
import { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { scopedCreate, scopedWhere } from "../../infrastructure/database/workspace-scope";

const ACTIVITY_SORT_FIELDS = ["subject", "type", "createdAt", "updatedAt"] as const;

@Injectable()
export class ActivitiesService {
  constructor(
    @Inject(TenantPrisma) private readonly prisma: TenantPrisma,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(WorkspaceRelationChecks) private readonly relations: WorkspaceRelationChecks,
  ) {}

  async list(
    workspaceId: string,
    query: CrmListQuery = {},
  ): Promise<PaginatedResponse<ActivityDto>> {
    const { page, pageSize, skip, take } = resolvePagination(query);
    const q = query.q?.trim();
    const where: Prisma.ActivityWhereInput = scopedWhere(workspaceId, {
      ...(query.status
        ? { type: query.status as NonNullable<Prisma.ActivityWhereInput["type"]> }
        : {}),
      ...(q
        ? {
            OR: [
              { subject: { contains: q, mode: "insensitive" as const } },
              { description: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    });
    const sort = parseSort(query.sort, ACTIVITY_SORT_FIELDS, {
      direction: "desc",
      field: "createdAt",
    });
    const orderBy = { [sort.field]: sort.direction } as Prisma.ActivityOrderByWithRelationInput;

    const [records, total] = await Promise.all([
      this.prisma.activity.findMany({ orderBy, skip, take, where }),
      this.prisma.activity.count({ where }),
    ]);
    return pageResponse(records.map(toDto), total, page, pageSize);
  }

  async create(
    workspaceId: string,
    userId: string,
    input: CreateActivityInput,
  ): Promise<ActivityDto> {
    await this.relations.assertAll(workspaceId, {
      company: input.companyId,
      contact: input.contactId,
      deal: input.dealId,
    });

    const record = await this.prisma.activity.create({
      data: scopedCreate(workspaceId, {
        companyId: input.companyId ?? null,
        contactId: input.contactId ?? null,
        createdById: userId,
        dealId: input.dealId ?? null,
        description: input.description ?? null,
        ownerId: userId,
        subject: input.subject,
        type: input.type,
      }),
    });
    await this.audit.emit({
      action: "activity.created",
      actorId: userId,
      classification: "BUSINESS",
      resourceId: record.id,
      resourceType: "activity",
      workspaceId,
    });
    return toDto(record);
  }

  async update(
    workspaceId: string,
    id: string,
    userId: string,
    input: UpdateActivityInput,
  ): Promise<ActivityDto> {
    const existing = await this.prisma.activity.findFirst({
      where: scopedWhere(workspaceId, { id }),
      select: { id: true },
    });
    if (!existing) throw new NotFoundException("Activity not found");

    const record = await this.prisma.activity.update({
      data: {
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.subject != null ? { subject: input.subject } : {}),
        ...(input.type !== undefined ? { type: input.type } : {}),
      },
      where: { id },
    });
    await this.audit.emit({
      action: "activity.updated",
      actorId: userId,
      classification: "BUSINESS",
      resourceId: id,
      resourceType: "activity",
      workspaceId,
    });
    return toDto(record);
  }
}

function toDto(record: Activity): ActivityDto {
  return {
    companyId: record.companyId,
    contactId: record.contactId,
    createdAt: record.createdAt.toISOString(),
    createdById: record.createdById,
    dealId: record.dealId,
    description: record.description,
    id: record.id,
    ownerId: record.ownerId,
    subject: record.subject,
    type: record.type,
    updatedAt: record.updatedAt.toISOString(),
    workspaceId: record.workspaceId,
  };
}
