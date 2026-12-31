import type { DealDto, PaginatedResponse, PipelineDto } from "@orbitcrm/contracts";
import { describe, expect, it } from "vitest";

import {
  applyDealReplacement,
  applyDealStageMove,
  boardColumnsFor,
  formatDealAmount,
  partitionDealsByStage,
  UNASSIGNED_COLUMN_ID,
} from "./deals-board";

function makeDeal(overrides: Partial<DealDto> = {}): DealDto {
  return {
    amount: "1000",
    companyId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    createdById: "user-1",
    currency: "USD",
    id: "deal-1",
    ownerId: null,
    stageId: "stage-1",
    status: "OPEN",
    title: "Acme renewal",
    updatedAt: "2026-01-01T00:00:00.000Z",
    workspaceId: "ws-1",
    ...overrides,
  };
}

function makeBoard(items: DealDto[]): PaginatedResponse<DealDto> {
  return { items, page: 1, pageSize: 100, total: items.length };
}

const pipeline: PipelineDto = {
  id: "pipeline-1",
  isDefault: true,
  name: "Sales",
  stages: [
    { id: "stage-2", name: "Negotiation", position: 2 },
    { id: "stage-1", name: "Qualification", position: 1 },
    { id: "stage-3", name: "Closing", position: 3 },
  ],
  workspaceId: "ws-1",
};

describe("boardColumnsFor", () => {
  it("orders columns by stage position", () => {
    expect(boardColumnsFor(pipeline).map((column) => column.name)).toEqual([
      "Qualification",
      "Negotiation",
      "Closing",
    ]);
  });

  it("returns no columns when no pipeline is selected", () => {
    expect(boardColumnsFor(undefined)).toEqual([]);
  });
});

describe("applyDealStageMove", () => {
  it("moves the matching deal to the target stage without mutating the snapshot", () => {
    const first = makeDeal({ id: "deal-1", stageId: "stage-1" });
    const second = makeDeal({ id: "deal-2", stageId: "stage-1", title: "Second deal" });
    const current = makeBoard([first, second]);

    const next = applyDealStageMove(current, "deal-1", "stage-2");

    expect(next?.items[0]?.stageId).toBe("stage-2");
    expect(next?.items[1]).toBe(second);
    expect(current.items[0]?.stageId).toBe("stage-1");
    expect(next).not.toBe(current);
  });

  it("returns the same snapshot when nothing changes", () => {
    const current = makeBoard([makeDeal()]);

    expect(applyDealStageMove(current, "deal-1", "stage-1")).toBe(current);
    expect(applyDealStageMove(current, "unknown-deal", "stage-2")).toBe(current);
  });

  it("handles a missing board snapshot", () => {
    expect(applyDealStageMove(undefined, "deal-1", "stage-2")).toBeUndefined();
  });
});

describe("applyDealReplacement", () => {
  it("replaces the deal with the server response", () => {
    const current = makeBoard([makeDeal(), makeDeal({ id: "deal-2", title: "Other" })]);
    const updated = makeDeal({ id: "deal-2", title: "Updated", status: "WON" });

    const next = applyDealReplacement(current, updated);

    expect(next?.items[1]).toEqual(updated);
    expect(next?.items).toHaveLength(2);
  });
});

describe("partitionDealsByStage", () => {
  const columns = boardColumnsFor(pipeline);

  it("groups deals into their stage columns", () => {
    const result = partitionDealsByStage(
      [
        makeDeal({ id: "deal-1", stageId: "stage-1" }),
        makeDeal({ id: "deal-2", stageId: "stage-1" }),
        makeDeal({ id: "deal-3", stageId: "stage-3" }),
      ],
      columns,
    );

    expect(result.byStage["stage-1"]?.map((deal) => deal.id)).toEqual(["deal-1", "deal-2"]);
    expect(result.byStage["stage-3"]?.map((deal) => deal.id)).toEqual(["deal-3"]);
    expect(result.byStage["stage-2"]).toEqual([]);
    expect(result.unassigned).toEqual([]);
  });

  it("collects deals with a missing or unknown stage as unassigned", () => {
    const result = partitionDealsByStage(
      [
        makeDeal({ id: "deal-1", stageId: null }),
        makeDeal({ id: "deal-2", stageId: "stage-other-pipeline" }),
      ],
      columns,
    );

    expect(result.unassigned.map((deal) => deal.id)).toEqual(["deal-1", "deal-2"]);
    expect(Object.keys(result.byStage)).not.toContain(UNASSIGNED_COLUMN_ID);
  });
});

describe("formatDealAmount", () => {
  it("formats a numeric amount in its currency", () => {
    expect(formatDealAmount("12500", "USD")).toBe("$12,500");
  });

  it("falls back gracefully for invalid currency codes", () => {
    expect(formatDealAmount("12500", "not-a-code")).toBe("not-a-code 12500");
  });
});
