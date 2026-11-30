import { NotFoundException } from "@nestjs/common";

import type { PrismaService } from "../../infrastructure/database/prisma.service";
import type { TenantPrisma } from "../../infrastructure/database/tenant-prisma.service";
import { WorkspaceRelationChecks } from "./workspace-relation-checks";

function createPrismaMock(found: boolean) {
  return {
    company: { findFirst: jest.fn().mockResolvedValue(found ? { id: "record-1" } : null) },
    contact: { findFirst: jest.fn().mockResolvedValue(found ? { id: "record-1" } : null) },
    deal: { findFirst: jest.fn().mockResolvedValue(found ? { id: "record-1" } : null) },
    lead: { findFirst: jest.fn().mockResolvedValue(found ? { id: "record-1" } : null) },
    pipelineStage: { findFirst: jest.fn().mockResolvedValue(found ? { id: "record-1" } : null) },
    workspaceMembership: {
      findFirst: jest.fn().mockResolvedValue(found ? { id: "member-1" } : null),
    },
  } as unknown as PrismaService;
}

describe("WorkspaceRelationChecks", () => {
  it("skips absent references", async () => {
    const prisma = createPrismaMock(false);
    const checks = new WorkspaceRelationChecks(prisma, prisma as unknown as TenantPrisma);

    await expect(checks.assertAll("workspace-1", { company: null })).resolves.toBeUndefined();
  });

  it("accepts a reference that exists in the workspace", async () => {
    const prisma = createPrismaMock(true);
    const checks = new WorkspaceRelationChecks(prisma, prisma as unknown as TenantPrisma);

    await expect(checks.assertAll("workspace-1", { company: "record-1" })).resolves.toBeUndefined();
  });

  it("rejects a reference that does not exist in the workspace", async () => {
    const prisma = createPrismaMock(false);
    const checks = new WorkspaceRelationChecks(prisma, prisma as unknown as TenantPrisma);

    await expect(
      checks.assertAll("workspace-1", { company: "foreign-record" }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("scopes a pipeline stage through its pipeline", async () => {
    const prisma = createPrismaMock(false);
    const checks = new WorkspaceRelationChecks(prisma, prisma as unknown as TenantPrisma);

    await expect(
      checks.assertAll("workspace-1", { pipelineStage: "foreign-stage" }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.pipelineStage.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ pipeline: { workspaceId: "workspace-1" } }),
      }),
    );
  });
});
