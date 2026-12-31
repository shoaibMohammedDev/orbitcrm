import type { DealDto, PaginatedResponse, PipelineDto } from "@orbitcrm/contracts";

export type DealsBoardData = PaginatedResponse<DealDto>;

export type BoardColumn = {
  droppable: boolean;
  id: string;
  name: string;
  position: number | null;
};

export const UNASSIGNED_COLUMN_ID = "__unassigned__";

export function applyDealStageMove(
  current: DealsBoardData | undefined,
  dealId: string,
  toStageId: string,
): DealsBoardData | undefined {
  if (!current) {
    return current;
  }

  let changed = false;
  const items = current.items.map((deal) => {
    if (deal.id !== dealId || deal.stageId === toStageId) {
      return deal;
    }

    changed = true;
    return { ...deal, stageId: toStageId };
  });

  return changed ? { ...current, items } : current;
}

export function applyDealReplacement(
  current: DealsBoardData | undefined,
  updated: DealDto,
): DealsBoardData | undefined {
  if (!current) {
    return current;
  }

  return {
    ...current,
    items: current.items.map((deal) => (deal.id === updated.id ? updated : deal)),
  };
}

export function boardColumnsFor(pipeline: PipelineDto | undefined): BoardColumn[] {
  if (!pipeline) {
    return [];
  }

  return [...pipeline.stages]
    .sort((left, right) => left.position - right.position)
    .map((stage) => ({
      droppable: true,
      id: stage.id,
      name: stage.name,
      position: stage.position,
    }));
}

export function partitionDealsByStage(
  deals: readonly DealDto[],
  columns: readonly BoardColumn[],
): { byStage: Record<string, DealDto[]>; unassigned: DealDto[] } {
  const knownStageIds = new Set(
    columns.filter((column) => column.droppable).map((column) => column.id),
  );
  const byStage: Record<string, DealDto[]> = {};
  for (const stageId of knownStageIds) {
    byStage[stageId] = [];
  }

  const unassigned: DealDto[] = [];
  for (const deal of deals) {
    if (deal.stageId && knownStageIds.has(deal.stageId)) {
      (byStage[deal.stageId] ??= []).push(deal);
    } else {
      unassigned.push(deal);
    }
  }

  return { byStage, unassigned };
}

export function formatDealAmount(amount: string, currency: string): string {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) {
    return `${currency} ${amount}`;
  }

  try {
    return new Intl.NumberFormat("en-US", {
      currency,
      maximumFractionDigits: 0,
      style: "currency",
    }).format(numeric);
  } catch {
    return `${currency} ${amount}`;
  }
}
