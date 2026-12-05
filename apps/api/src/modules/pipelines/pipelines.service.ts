import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { PipelineDto, ReorderStagesInput } from "@orbitcrm/contracts";
import type { Pipeline, PipelineStage } from "@orbitcrm/database";

import { boundedTake } from "../../common/pagination";
import { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { scopedWhere } from "../../infrastructure/database/workspace-scope";

const DEFAULT_STAGES = ["Qualification", "Discovery", "Proposal", "Negotiation", "Closing"];

type PipelineWithStages = Pipeline & { stages: PipelineStage[] };

@Injectable()
export class PipelinesService {
  constructor(@Inject(TenantPrisma) private readonly prisma: TenantPrisma) {}

  async list(workspaceId: string): Promise<PipelineDto[]> {
    await this.ensureDefault(workspaceId);

    const records = await this.prisma.pipeline.findMany({
      include: { stages: { orderBy: { position: "asc" } } },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      take: boundedTake(),
      where: scopedWhere(workspaceId),
    });

    return records.map(toPipelineDto);
  }

  async create(workspaceId: string, name: string): Promise<PipelineDto> {
    const record = await this.prisma.pipeline.create({
      data: { name, workspaceId },
      include: { stages: true },
    });

    return toPipelineDto(record);
  }

  async reorder(
    workspaceId: string,
    pipelineId: string,
    input: ReorderStagesInput,
  ): Promise<PipelineDto> {
    const pipeline = await this.prisma.pipeline.findFirst({
      include: { stages: true },
      where: scopedWhere(workspaceId, { id: pipelineId }),
    });

    if (!pipeline) {
      throw new NotFoundException("Pipeline not found");
    }

    const stageIds = new Set(pipeline.stages.map((stage) => stage.id));

    /*
     * The submitted IDs must match the pipeline's stage IDs exactly. Missing, extra, or foreign IDs
     * are rejected, so a reorder can only change the order of existing stages.
     */
    if (input.stageIds.length !== stageIds.size || input.stageIds.some((id) => !stageIds.has(id))) {
      throw new NotFoundException("Stage list does not match this pipeline");
    }

    // WARNING: Sequential position updates can transiently violate UNIQUE(pipelineId, position) when stages swap.
    await this.prisma.$transaction(async (tx) => {
      for (const [index, id] of input.stageIds.entries()) {
        await tx.pipelineStage.update({ data: { position: index + 1 }, where: { id } });
      }
    });

    const updated = await this.prisma.pipeline.findFirstOrThrow({
      include: { stages: { orderBy: { position: "asc" } } },
      where: scopedWhere(workspaceId, { id: pipelineId }),
    });

    return toPipelineDto(updated);
  }

  async defaultStageId(workspaceId: string): Promise<string | null> {
    const pipeline = await this.ensureDefault(workspaceId);
    // "First stage" means the lowest position, not the earliest creation time.
    return pipeline.stages[0]?.id ?? null;
  }

  /*
   * Lazily seeds a default pipeline and its standard stages when the workspace has none. Callers
   * rely on this to guarantee a pipeline exists before listing stages or assigning a default stage.
   */
  private async ensureDefault(workspaceId: string): Promise<PipelineWithStages> {
    const existing = await this.prisma.pipeline.findFirst({
      include: { stages: { orderBy: { position: "asc" } } },
      where: scopedWhere(workspaceId),
    });

    if (existing) {
      return existing;
    }

    return this.prisma.$transaction(async (transaction) => {
      const pipeline = await transaction.pipeline.create({
        data: { isDefault: true, name: "Default Pipeline", workspaceId },
      });

      await transaction.pipelineStage.createMany({
        data: DEFAULT_STAGES.map((name, index) => ({
          name,
          pipelineId: pipeline.id,
          position: index + 1,
        })),
      });

      return transaction.pipeline.findFirstOrThrow({
        include: { stages: { orderBy: { position: "asc" } } },
        where: { id: pipeline.id },
      });
    });
  }
}

function toPipelineDto(record: PipelineWithStages): PipelineDto {
  return {
    id: record.id,
    isDefault: record.isDefault,
    name: record.name,
    stages: record.stages.map((stage) => ({
      id: stage.id,
      name: stage.name,
      position: stage.position,
    })),
    workspaceId: record.workspaceId,
  };
}
