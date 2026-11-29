import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type {
  DealDto,
  DealStageTotal,
  CreateDealInput,
  UpdateDealInput,
} from "@orbitcrm/contracts";
import { DealStatus, Prisma, type Deal } from "@orbitcrm/database";

import { boundedTake } from "../../common/pagination";
import { WorkspaceRelationChecks } from "../../common/tenancy/workspace-relation-checks";
import { PrismaService } from "../../infrastructure/database/prisma.service";
import { scopedCreate, scopedWhere } from "../../infrastructure/database/workspace-scope";
import { PipelinesService } from "../pipelines/pipelines.service";

@Injectable()
export class DealsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(PipelinesService) private readonly pipelines: PipelinesService,
    @Inject(WorkspaceRelationChecks) private readonly relations: WorkspaceRelationChecks,
  ) {}

  async list(workspaceId: string): Promise<DealDto[]> {
    const records = await this.prisma.deal.findMany({
      orderBy: { createdAt: "desc" },
      take: boundedTake(),
      where: scopedWhere(workspaceId),
    });

    return records.map(toDealDto);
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

    return toDealDto(record);
  }

  async update(workspaceId: string, id: string, input: UpdateDealInput): Promise<DealDto> {
    const existing = await this.prisma.deal.findFirst({
      where: scopedWhere(workspaceId, { id }),
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException("Deal not found");
    }

    await this.relations.assertAll(workspaceId, {
      company: input.companyId,
      pipelineStage: input.stageId,
    });

    // NOTE: No deal-stage transition guard exists; any stageId and status supplied by the client is accepted.
    const record = await this.prisma.deal.update({
      data: {
        ...(input.amount != null ? { amount: new Prisma.Decimal(input.amount) } : {}),
        ...(input.companyId !== undefined ? { companyId: input.companyId } : {}),
        ...(input.currency != null ? { currency: input.currency } : {}),
        ...(input.stageId !== undefined ? { stageId: input.stageId } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.title != null ? { title: input.title } : {}),
      },
      where: { id },
    });

    return toDealDto(record);
  }

  /**
   * Returns open-deal totals bucketed by stage and currency.
   *
   * @remarks Amounts are summed per (stageId, currency) using exact Prisma.Decimal arithmetic. No
   * currency conversion is applied, so each currency in a stage is reported as a separate row.
   */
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

      // Stages without deals still get a zero row so the UI can render every configured stage.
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
