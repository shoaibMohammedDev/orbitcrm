import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { ActivityDto, CreateActivityInput, UpdateActivityInput } from "@orbitcrm/contracts";
import type { Activity } from "@orbitcrm/database";

import { AuditService } from "../../common/audit/audit.service";
import { boundedTake } from "../../common/pagination";
import { WorkspaceRelationChecks } from "../../common/tenancy/workspace-relation-checks";
import { PrismaService } from "../../infrastructure/database/prisma.service";
import { scopedCreate, scopedWhere } from "../../infrastructure/database/workspace-scope";

@Injectable()
export class ActivitiesService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(WorkspaceRelationChecks) private readonly relations: WorkspaceRelationChecks,
  ) {}

  async list(workspaceId: string): Promise<ActivityDto[]> {
    const records = await this.prisma.activity.findMany({
      orderBy: { createdAt: "desc" },
      take: boundedTake(),
      where: scopedWhere(workspaceId),
    });
    return records.map(toDto);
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
