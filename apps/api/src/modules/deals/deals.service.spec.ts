import { Prisma } from "@orbitcrm/database";

import { DealsService } from "./deals.service";
import type { StageRef } from "./stage-transitions";

const now = new Date("2026-11-29T00:00:00.000Z");

const stages: Record<string, StageRef> = {
  "stage-1": {
    id: "stage-1",
    name: "Qualification",
    pipelineId: "pipeline-1",
    position: 1,
  },
  "stage-2": {
    id: "stage-2",
    name: "Discovery",
    pipelineId: "pipeline-1",
    position: 2,
  },
  "stage-3": {
    id: "stage-3",
    name: "Proposal",
    pipelineId: "pipeline-1",
    position: 3,
  },
  "stage-won": {
    id: "stage-won",
    name: "Closed Won",
    pipelineId: "pipeline-1",
    position: 4,
  },
};

function buildDeal() {
  return {
    amount: new Prisma.Decimal("250.00"),
    companyId: null,
    createdAt: now,
    createdById: "actor-1",
    currency: "USD",
    id: "deal-1",
    ownerId: "owner-1",
    stageId: "stage-1",
    status: "OPEN",
    title: "Renewal",
    updatedAt: now,
    workspaceId: "workspace-1",
  };
}

function setup() {
  const deal = buildDeal();
  const tx = {
    deal: { update: jest.fn().mockImplementation(async ({ data }) => ({ ...deal, ...data })) },
    dealStageTransition: { create: jest.fn().mockResolvedValue(undefined) },
  };
  const prisma = {
    $transaction: jest.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
    deal: { findFirst: jest.fn().mockResolvedValue(deal) },
    pipelineStage: {
      findFirst: jest.fn(async ({ where }: { where: { id: string } }) => stages[where.id] ?? null),
    },
  };
  const relations = { assertAll: jest.fn().mockResolvedValue(undefined) };
  const audit = { emit: jest.fn().mockResolvedValue(undefined) };
  const notifications = { create: jest.fn().mockResolvedValue(undefined) };
  const pipelines = { defaultStageId: jest.fn().mockResolvedValue("stage-1") };

  const service = new DealsService(
    prisma as never,
    pipelines as never,
    relations as never,
    audit as never,
    notifications as never,
  );

  return { service, tx, prisma, audit, notifications, relations };
}

describe("DealsService.moveStage", () => {
  it("moves one step forward and records immutable history", async () => {
    const { service, tx, audit, notifications } = setup();

    const result = await service.moveStage("workspace-1", "deal-1", "actor-1", "stage-2");

    expect(result.status).toBe("OPEN");
    expect(result.stageId).toBe("stage-2");
    expect(tx.dealStageTransition.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorId: "actor-1",
          dealId: "deal-1",
          toStageId: "stage-2",
        }),
      }),
    );
    expect(audit.emit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "deal.stage.changed", classification: "BUSINESS" }),
    );
    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Deal stage changed", type: "INFO" }),
    );
  });

  it("sets WON and notifies when moving to Closed Won", async () => {
    const { service, notifications } = setup();

    const result = await service.moveStage("workspace-1", "deal-1", "actor-1", "stage-won");

    expect(result.status).toBe("WON");
    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Deal won", type: "SUCCESS", userId: "owner-1" }),
    );
  });

  it("rejects an illegal jump without writing history", async () => {
    const { service, tx } = setup();

    await expect(service.moveStage("workspace-1", "deal-1", "actor-1", "stage-3")).rejects.toThrow(
      "Illegal deal stage transition",
    );
    expect(tx.dealStageTransition.create).not.toHaveBeenCalled();
  });

  it("rejects a no-op transition", async () => {
    const { service } = setup();

    await expect(service.moveStage("workspace-1", "deal-1", "actor-1", "stage-1")).rejects.toThrow(
      "Deal is already in this stage",
    );
  });
});
