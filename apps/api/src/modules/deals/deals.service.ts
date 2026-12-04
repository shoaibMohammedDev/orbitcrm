import { HttpException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type {
  BulkActionInput,
  BulkActionResult,
  CreateDealInput,
  CrmListQuery,
  DealDto,
  DealStageTotal,
  PaginatedResponse,
  UpdateDealInput,
} from "@orbitcrm/contracts";
import { DealStatus, Prisma, type Deal, type PipelineStage } from "@orbitcrm/database";

import { AuditService } from "../../common/audit/audit.service";
import { pageResponse, parseSort, resolvePagination } from "../../common/pagination";
import { WorkspaceRelationChecks } from "../../common/tenancy/workspace-relation-checks";
import { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { scopedCreate, scopedWhere } from "../../infrastructure/database/workspace-scope";
import { NotificationsService } from "../notifications/notifications.service";
import { PipelinesService } from "../pipelines/pipelines.service";
import { toCsv, type CsvValue } from "../reports/csv";
import { isAllowedStageTransition, statusForStage, type StageRef } from "./stage-transitions";

const DEAL_SORT_FIELDS = [
  "title",
  "amount",
  "status",
  "currency",
  "createdAt",
  "updatedAt",
] as const;

@Injectable()
export class DealsService {
  constructor(
    @Inject(TenantPrisma) private readonly prisma: TenantPrisma,
    @Inject(PipelinesService) private readonly pipelines: PipelinesService,
    @Inject(WorkspaceRelationChecks) private readonly relations: WorkspaceRelationChecks,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
  ) {}

  async list(workspaceId: string, query: CrmListQuery = {}): Promise<PaginatedResponse<DealDto>> {
    const { page, pageSize, skip, take } = resolvePagination(query);
    const where = this.whereFor(workspaceId, query);
    const sort = parseSort(query.sort, DEAL_SORT_FIELDS, {
      direction: "desc",
      field: "createdAt",
    });
    const orderBy = { [sort.field]: sort.direction } as Prisma.DealOrderByWithRelationInput;

    const [records, total] = await Promise.all([
      this.prisma.deal.findMany({ orderBy, skip, take, where }),
      this.prisma.deal.count({ where }),
    ]);

    return pageResponse(records.map(toDealDto), total, page, pageSize);
  }

  async get(workspaceId: string, id: string): Promise<DealDto> {
    const record = await this.prisma.deal.findFirst({
      where: scopedWhere(workspaceId, { id }),
    });

    if (!record) {
      throw new NotFoundException("Deal not found");
    }

    return toDealDto(record);
  }

  async create(workspaceId: string, userId: string, input: CreateDealInput): Promise<DealDto> {
    await this.relations.assertAll(workspaceId, {
      company: input.companyId,
      pipelineStage: input.stageId,
    });
    const stageId = input.stageId ?? (await this.pipelines.defaultStageId(workspaceId));

    const record = await this.prisma.deal.create({
      data: scopedCreate(workspaceId, {
        amount: new Prisma.Decimal(input.amount),
        companyId: input.companyId ?? null,
        createdById: userId,
        currency: input.currency,
        ownerId: userId,
        stageId,
        title: input.title,
      }),
    });

    await this.audit.emit({
      action: "deal.created",
      actorId: userId,
      classification: "BUSINESS",
      metadata: { title: record.title },
      resourceId: record.id,
      resourceType: "deal",
      workspaceId,
    });

    return toDealDto(record);
  }

  async update(
    workspaceId: string,
    id: string,
    userId: string,
    input: UpdateDealInput,
  ): Promise<DealDto> {
    const existing = await this.prisma.deal.findFirst({
      select: { id: true, stageId: true },
      where: scopedWhere(workspaceId, { id }),
    });

    if (!existing) {
      throw new NotFoundException("Deal not found");
    }

    await this.relations.assertAll(workspaceId, {
      company: input.companyId,
      pipelineStage: input.stageId,
    });

    let statusForNewStage: DealStatus | undefined;
    if (input.stageId && input.stageId !== existing.stageId) {
      const target = await this.stageRef(workspaceId, input.stageId);
      if (!target) {
        throw new NotFoundException("Stage not found in this workspace");
      }
      const source = existing.stageId ? await this.stageRef(workspaceId, existing.stageId) : null;
      if (!isAllowedStageTransition(source, target)) {
        throw new HttpException("Illegal deal stage transition", 422);
      }
      statusForNewStage = statusForStage(target.name);
      await this.prisma.dealStageTransition.create({
        data: {
          actorId: userId,
          dealId: id,
          fromStageId: existing.stageId,
          toStageId: input.stageId,
        },
      });
    }

    const record = await this.prisma.deal.update({
      data: {
        ...(input.amount != null ? { amount: new Prisma.Decimal(input.amount) } : {}),
        ...(input.companyId !== undefined ? { companyId: input.companyId } : {}),
        ...(input.currency != null ? { currency: input.currency } : {}),
        ...(input.stageId !== undefined ? { stageId: input.stageId } : {}),
        ...(statusForNewStage ? { status: statusForNewStage } : {}),
        ...(input.status !== undefined && !statusForNewStage ? { status: input.status } : {}),
        ...(input.title != null ? { title: input.title } : {}),
      },
      where: { id },
    });

    await this.audit.emit({
      action: "deal.updated",
      actorId: userId,
      classification: "BUSINESS",
      metadata: { stageId: record.stageId },
      resourceId: id,
      resourceType: "deal",
      workspaceId,
    });

    return toDealDto(record);
  }

  async moveStage(
    workspaceId: string,
    id: string,
    userId: string,
    stageId: string,
  ): Promise<DealDto> {
    const deal = await this.prisma.deal.findFirst({
      select: { id: true, ownerId: true, stageId: true },
      where: scopedWhere(workspaceId, { id }),
    });

    if (!deal) {
      throw new NotFoundException("Deal not found");
    }
    if (deal.stageId === stageId) {
      throw new HttpException("Deal is already in this stage", 422);
    }

    await this.relations.assertAll(workspaceId, { pipelineStage: stageId });

    const target = await this.stageRef(workspaceId, stageId);
    if (!target) {
      throw new NotFoundException("Stage not found in this workspace");
    }
    const source = deal.stageId ? await this.stageRef(workspaceId, deal.stageId) : null;
    if (!isAllowedStageTransition(source, target)) {
      throw new HttpException("Illegal deal stage transition", 422);
    }

    const status = statusForStage(target.name);
    const updated = await this.prisma.$transaction(async (tx) => {
      const record = await tx.deal.update({
        data: { stageId, status },
        where: { id },
      });
      await tx.dealStageTransition.create({
        data: {
          actorId: userId,
          dealId: id,
          fromStageId: deal.stageId,
          toStageId: stageId,
        },
      });
      return record;
    });

    await this.audit.emit({
      action: "deal.stage.changed",
      actorId: userId,
      classification: "BUSINESS",
      metadata: { fromStageId: deal.stageId, status, toStageId: stageId },
      resourceId: id,
      resourceType: "deal",
      workspaceId,
    });

    await this.notifications.create({
      body: `Deal moved to ${target.name}.`,
      resourceId: id,
      resourceType: "deal",
      title: status === "WON" ? "Deal won" : status === "LOST" ? "Deal lost" : "Deal stage changed",
      type: status === "WON" ? "SUCCESS" : status === "LOST" ? "WARNING" : "INFO",
      userId: deal.ownerId ?? userId,
      workspaceId,
    });

    return toDealDto(updated);
  }

  async assignOwner(
    workspaceId: string,
    id: string,
    userId: string,
    ownerId: string | null,
  ): Promise<DealDto> {
    const existing = await this.prisma.deal.findFirst({
      where: scopedWhere(workspaceId, { id }),
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException("Deal not found");
    }

    await this.relations.assertAll(workspaceId, { user: ownerId });

    const record = await this.prisma.deal.update({
      data: { ownerId },
      where: { id },
    });

    await this.audit.emit({
      action: "deal.owner.assigned",
      actorId: userId,
      classification: "BUSINESS",
      metadata: { ownerId },
      resourceId: id,
      resourceType: "deal",
      workspaceId,
    });

    return toDealDto(record);
  }

  async bulk(
    workspaceId: string,
    userId: string,
    input: BulkActionInput,
  ): Promise<BulkActionResult> {
    const scopedIds = await this.prisma.deal.findMany({
      select: { id: true },
      where: scopedWhere(workspaceId, { id: { in: input.ids } }),
    });
    const ids = scopedIds.map((deal) => deal.id);

    if (input.action === "assign") {
      await this.relations.assertAll(workspaceId, { user: input.ownerId });
    }

    if (input.action === "delete") {
      await this.prisma.deal.deleteMany({
        where: scopedWhere(workspaceId, { id: { in: ids } }),
      });
    } else {
      const data =
        input.action === "archive"
          ? { status: DealStatus.LOST }
          : { ownerId: input.ownerId ?? null };
      await this.prisma.deal.updateMany({
        data,
        where: scopedWhere(workspaceId, { id: { in: ids } }),
      });
    }

    await Promise.all(
      ids.map((id) =>
        this.audit.emit({
          action: `deal.bulk.${input.action}`,
          actorId: userId,
          classification: "BUSINESS",
          metadata: { action: input.action, targetCount: ids.length },
          resourceId: id,
          resourceType: "deal",
          workspaceId,
        }),
      ),
    );

    return { action: input.action, affected: ids.length, ids };
  }

  async byStage(workspaceId: string): Promise<DealStageTotal[]> {
    const deals = await this.prisma.deal.findMany({
      include: { stage: true },
      where: scopedWhere(workspaceId, { status: DealStatus.OPEN }),
    });
    const stages = await this.prisma.pipelineStage.findMany({
      include: { pipeline: true },
      orderBy: { position: "asc" },
      where: { pipeline: { workspaceId } },
    });

    const totals = new Map<string, { currency: string; count: number; total: Prisma.Decimal }>();

    for (const deal of deals) {
      const key = `${deal.stageId ?? "none"}:${deal.currency}`;
      const entry = totals.get(key) ?? {
        count: 0,
        currency: deal.currency,
        total: new Prisma.Decimal(0),
      };
      entry.count += 1;
      entry.total = entry.total.plus(deal.amount);
      totals.set(key, entry);
    }

    return stages.flatMap((stage) => {
      const stageTotals = [...totals.entries()]
        .filter(([key]) => key.startsWith(`${stage.id}:`))
        .map(([, entry]) => ({
          currency: entry.currency,
          dealCount: entry.count,
          stageId: stage.id,
          stageName: stage.name,
          totalAmount: entry.total.toFixed(2),
        }));

      return stageTotals.length > 0
        ? stageTotals
        : [
            {
              currency: "",
              dealCount: 0,
              stageId: stage.id,
              stageName: stage.name,
              totalAmount: "0.00",
            },
          ];
    });
  }

  async exportCsv(workspaceId: string, query: CrmListQuery): Promise<string> {
    const records = await this.prisma.deal.findMany({
      orderBy: { createdAt: "desc" },
      where: this.whereFor(workspaceId, query),
    });
    const rows: CsvValue[][] = records.map((deal) => [
      deal.id,
      deal.title,
      deal.amount.toFixed(2),
      deal.currency,
      deal.status,
      deal.stageId,
      deal.companyId,
      deal.ownerId,
      deal.createdAt.toISOString(),
    ]);
    return toCsv(
      [
        "Id",
        "Title",
        "Amount",
        "Currency",
        "Status",
        "StageId",
        "CompanyId",
        "OwnerId",
        "CreatedAt",
      ],
      rows,
    );
  }

  private whereFor(workspaceId: string, query: CrmListQuery): Prisma.DealWhereInput {
    const q = query.q?.trim();
    return scopedWhere(workspaceId, {
      ...(query.status ? { status: query.status as DealStatus } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" as const } },
              { currency: { contains: q, mode: "insensitive" as const } },
              { company: { name: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    });
  }

  private async stageRef(workspaceId: string, id: string): Promise<StageRef | null> {
    const stage: Pick<PipelineStage, "id" | "name" | "pipelineId" | "position"> | null =
      await this.prisma.pipelineStage.findFirst({
        select: { id: true, name: true, pipelineId: true, position: true },
        where: { id, pipeline: { workspaceId } },
      });
    return stage;
  }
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
