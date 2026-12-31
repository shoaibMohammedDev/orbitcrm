"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";

import type { DealDto, PipelineDto } from "@orbitcrm/contracts";
import { Alert, Badge, cn } from "@orbitcrm/ui";

import {
  boardColumnsFor,
  formatDealAmount,
  partitionDealsByStage,
  UNASSIGNED_COLUMN_ID,
  type BoardColumn,
} from "@/lib/deals-board";

const DEAL_PREFIX = "deal:";
const STAGE_PREFIX = "stage:";

function dealDragId(dealId: string): string {
  return `${DEAL_PREFIX}${dealId}`;
}

function stageDropId(stageId: string): string {
  return `${STAGE_PREFIX}${stageId}`;
}

function DealCard({ deal, dragging = false }: { deal: DealDto; dragging?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-surface p-3 shadow-sm",
        dragging && "rotate-1 opacity-90 shadow-lg",
      )}
    >
      <Link
        className="line-clamp-2 text-sm font-medium text-foreground hover:underline"
        href={`/deals/${deal.id}`}
        onPointerDown={(event) => event.stopPropagation()}
      >
        {deal.title}
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-foreground">
          {formatDealAmount(deal.amount, deal.currency)}
        </span>
        {deal.status === "WON" ? <Badge variant="success">Won</Badge> : null}
        {deal.status === "LOST" ? <Badge variant="danger">Lost</Badge> : null}
      </div>
    </div>
  );
}

function DraggableDealCard({ canDrag, deal }: { canDrag: boolean; deal: DealDto }) {
  const { attributes, isDragging, listeners, setNodeRef, transform } = useDraggable({
    data: { dealId: deal.id, fromStageId: deal.stageId },
    disabled: !canDrag,
    id: dealDragId(deal.id),
  });

  const style = transform ? { transform: CSS.Translate.toString(transform) } : undefined;

  return (
    <div
      aria-label={`Deal ${deal.title}`}
      className={cn(
        "touch-none rounded-xl focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none",
        canDrag ? "cursor-grab active:cursor-grabbing" : "cursor-default",
        isDragging && "opacity-50",
      )}
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
    >
      <DealCard deal={deal} />
    </div>
  );
}

function KanbanColumn({
  canDrag,
  column,
  deals,
}: {
  canDrag: boolean;
  column: BoardColumn;
  deals: readonly DealDto[];
}) {
  const { isOver, setNodeRef } = useDroppable({
    disabled: !column.droppable || !canDrag,
    id: stageDropId(column.id),
  });

  return (
    <section
      aria-label={`${column.name} stage, ${deals.length} deals`}
      className={cn(
        "flex min-h-[260px] w-[280px] shrink-0 flex-col rounded-2xl border border-border bg-surface-muted/60 p-3 transition-colors",
        isOver && column.droppable && "border-brand-400 bg-brand-50/60 ring-2 ring-brand-200",
      )}
      ref={setNodeRef}
    >
      <header className="flex items-start justify-between gap-2 px-1 pb-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{column.name}</h2>
          {column.position !== null ? (
            <p className="text-xs text-muted-foreground">Stage {column.position}</p>
          ) : null}
        </div>
        <Badge variant="neutral">{deals.length}</Badge>
      </header>
      <div className="flex flex-1 flex-col gap-2">
        {deals.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
            {column.droppable && canDrag ? "Drop a deal here" : "No deals"}
          </p>
        ) : (
          deals.map((deal) => (
            <DraggableDealCard canDrag={canDrag && column.droppable} deal={deal} key={deal.id} />
          ))
        )}
      </div>
    </section>
  );
}

export function KanbanBoard({
  canDrag,
  deals,
  onMoveDeal,
  pipeline,
}: {
  canDrag: boolean;
  deals: readonly DealDto[];
  onMoveDeal: (dealId: string, toStageId: string) => void;
  pipeline: PipelineDto | undefined;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const columns = useMemo<BoardColumn[]>(() => boardColumnsFor(pipeline), [pipeline]);

  const { byStage, unassigned } = useMemo(
    () => partitionDealsByStage(deals, columns),
    [columns, deals],
  );

  const allColumns = useMemo<BoardColumn[]>(() => {
    if (unassigned.length === 0) {
      return columns;
    }

    return [
      ...columns,
      { droppable: false, id: UNASSIGNED_COLUMN_ID, name: "Unassigned", position: null },
    ];
  }, [columns, unassigned.length]);

  const activeDeal = activeId ? deals.find((deal) => dealDragId(deal.id) === activeId) : undefined;

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveId(null);

    if (!over || !canDrag) {
      return;
    }

    const deal = deals.find((item) => dealDragId(item.id) === String(active.id));
    const overId = String(over.id);
    if (!deal || !overId.startsWith(STAGE_PREFIX)) {
      return;
    }

    const toStageId = overId.slice(STAGE_PREFIX.length);
    if (!toStageId || deal.stageId === toStageId) {
      return;
    }

    onMoveDeal(deal.id, toStageId);
  }

  if (!pipeline) {
    return <Alert variant="info">No pipelines are configured yet.</Alert>;
  }

  return (
    <DndContext
      accessibility={{
        announcements: {
          onDragCancel: ({ active }) =>
            `Moving ${String(active.id)} was cancelled. The deal stayed in its stage.`,
          onDragEnd: ({ active, over }) =>
            over
              ? `Deal ${String(active.id)} dropped on ${String(over.id)}.`
              : `Deal ${String(active.id)} dropped outside any stage.`,
          onDragOver: ({ active, over }) =>
            over
              ? `Deal ${String(active.id)} is over ${String(over.id)}.`
              : `Deal ${String(active.id)} is not over a stage.`,
          onDragStart: ({ active }) => `Picked up deal ${String(active.id)}.`,
        },
      }}
      collisionDetection={closestCorners}
      onDragCancel={() => setActiveId(null)}
      onDragEnd={handleDragEnd}
      onDragStart={handleDragStart}
      sensors={sensors}
    >
      <div className="overflow-x-auto pb-2">
        <div className="flex gap-4">
          {allColumns.map((column) => (
            <KanbanColumn
              canDrag={canDrag}
              column={column}
              deals={column.id === UNASSIGNED_COLUMN_ID ? unassigned : (byStage[column.id] ?? [])}
              key={column.id}
            />
          ))}
        </div>
      </div>
      <DragOverlay dropAnimation={null}>
        {activeDeal ? <DealCard deal={activeDeal} dragging /> : null}
      </DragOverlay>
    </DndContext>
  );
}
