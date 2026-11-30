import { Inject, Injectable, NotFoundException } from "@nestjs/common";

import { PrismaService } from "../../infrastructure/database/prisma.service";
import { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { scopedWhere } from "../../infrastructure/database/workspace-scope";

export type WorkspaceRelation = "company" | "contact" | "deal" | "lead" | "pipelineStage" | "user";

export type WorkspaceRelationRefs = Partial<Record<WorkspaceRelation, string | null | undefined>>;

/*
 * Every foreign key a write may set must first be proven to resolve inside the active workspace.
 * Checks reuse the scoped Prisma helpers so the workspace condition cannot be bypassed; they do
 * not rely on the database.
 */
@Injectable()
export class WorkspaceRelationChecks {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(TenantPrisma) private readonly tenant: TenantPrisma,
  ) {}

  /**
   * Asserts that every supplied relation reference resolves inside the active workspace.
   *
   * @remarks Missing references and references outside the workspace both produce the same 404,
   * so a caller cannot use the response to distinguish the two.
   * @throws NotFoundException when any reference does not resolve in the workspace.
   */
  async assertAll(workspaceId: string, refs: WorkspaceRelationRefs): Promise<void> {
    for (const [relation, value] of Object.entries(refs)) {
      if (!value) {
        continue;
      }

      const exists = await this.exists(workspaceId, relation as WorkspaceRelation, value);

      if (!exists) {
        throw new NotFoundException(`${relation} not found in this workspace`);
      }
    }
  }

  private async exists(
    workspaceId: string,
    relation: WorkspaceRelation,
    id: string,
  ): Promise<boolean> {
    switch (relation) {
      case "company":
        return Boolean(
          await this.prisma.company.findFirst({
            where: scopedWhere(workspaceId, { id }),
            select: { id: true },
          }),
        );
      case "contact":
        return Boolean(
          await this.prisma.contact.findFirst({
            where: scopedWhere(workspaceId, { id }),
            select: { id: true },
          }),
        );
      case "deal":
        return Boolean(
          await this.prisma.deal.findFirst({
            where: scopedWhere(workspaceId, { id }),
            select: { id: true },
          }),
        );
      case "lead":
        return Boolean(
          await this.tenant.lead.findFirst({
            where: scopedWhere(workspaceId, { id }),
            select: { id: true },
          }),
        );
      case "pipelineStage":
        // Stages carry no workspaceId; ownership is proven through the parent pipeline.
        return Boolean(
          await this.prisma.pipelineStage.findFirst({
            where: { id, pipeline: { workspaceId } },
            select: { id: true },
          }),
        );
      case "user":
        return Boolean(
          await this.prisma.workspaceMembership.findFirst({
            where: scopedWhere(workspaceId, { userId: id }),
            select: { id: true },
          }),
        );
    }
  }
}
