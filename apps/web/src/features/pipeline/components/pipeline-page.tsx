"use client";

import { type FormEvent, useState } from "react";

import {
  Alert,
  Button,
  Card,
  CardContent,
  FormField,
  Input,
  PageHeader,
  Skeleton,
} from "@orbitcrm/ui";

import { useDealsBoard } from "@/hooks/use-deals-board";

import { KanbanBoard } from "./kanban-board";

export function PipelinePage({ canDrag, canManage }: { canDrag: boolean; canManage: boolean }) {
  const board = useDealsBoard();
  const [selectedPipelineId, setSelectedPipelineId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const activePipeline =
    board.pipelines.find((pipeline) => pipeline.id === selectedPipelineId) ??
    board.pipelines.find((pipeline) => pipeline.isDefault) ??
    board.pipelines[0];

  const loading = board.isDealsLoading || board.isPipelinesLoading;
  const error = formError ?? board.pipelinesError ?? board.dealsError;

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      return;
    }

    setFormError(null);
    board.createPipeline.mutate(trimmed, {
      onError: (cause) =>
        setFormError(cause instanceof Error ? cause.message : "Could not create the pipeline."),
      onSuccess: (created) => {
        setName("");
        setSelectedPipelineId(created.id);
      },
    });
  }

  return (
    <>
      <PageHeader
        description="Drag deals between stages to update the pipeline. Moves apply instantly and roll back if the server rejects them."
        eyebrow="CRM"
        title="Deal pipeline"
      />

      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}

      {!canDrag ? (
        <Alert className="mt-6" variant="info">
          You have read-only access to this pipeline. Deals can be viewed but not moved.
        </Alert>
      ) : null}

      {canManage ? (
        <Card className="mt-6">
          <CardContent className="p-5">
            <form className="flex flex-wrap items-end gap-3" onSubmit={handleCreate}>
              <FormField htmlFor="pipeline-name" label="New pipeline" required>
                <Input
                  id="pipeline-name"
                  onChange={(event) => setName(event.target.value)}
                  required
                  value={name}
                />
              </FormField>
              <Button
                disabled={board.createPipeline.isPending || name.trim().length === 0}
                type="submit"
              >
                {board.createPipeline.isPending ? "Adding…" : "Add pipeline"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {board.pipelines.length > 1 ? (
        <div aria-label="Select pipeline" className="mt-6 flex flex-wrap gap-2" role="tablist">
          {board.pipelines.map((pipeline) => {
            const selected = pipeline.id === activePipeline?.id;
            return (
              <Button
                aria-selected={selected}
                key={pipeline.id}
                onClick={() => setSelectedPipelineId(pipeline.id)}
                role="tab"
                size="sm"
                variant={selected ? "primary" : "secondary"}
              >
                {pipeline.name}
                {pipeline.isDefault ? " · Default" : ""}
              </Button>
            );
          })}
        </div>
      ) : null}

      <div className="mt-6">
        {loading ? (
          <Skeleton className="h-72 rounded-xl" />
        ) : (
          <KanbanBoard
            canDrag={canDrag}
            deals={board.deals}
            onMoveDeal={(dealId, toStageId) => board.moveDealStage.mutate({ dealId, toStageId })}
            pipeline={activePipeline}
          />
        )}
      </div>

      {!loading && board.totalDeals > board.deals.length ? (
        <p className="mt-4 text-xs text-muted-foreground">
          Showing {board.deals.length} of {board.totalDeals} deals. Use the deals list for the full
          table.
        </p>
      ) : null}
    </>
  );
}
