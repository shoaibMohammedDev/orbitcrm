import type { DealDto, PipelineDto } from "@orbitcrm/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useToast } from "@orbitcrm/ui";

import { requestJson } from "@/lib/api-request";
import { API_BASE_URL } from "@/lib/api-base-url";
import { applyDealReplacement, applyDealStageMove, type DealsBoardData } from "@/lib/deals-board";
import { fetchList } from "@/lib/pagination";

const BOARD_PAGE_SIZE = 100;

export const dealsBoardKeys = {
  deals: ["deals", "board"] as const,
  pipelines: ["pipelines"] as const,
};

export type MoveDealStageVariables = {
  dealId: string;
  toStageId: string;
};

async function fetchPipelines(signal?: AbortSignal): Promise<PipelineDto[]> {
  const response = await fetch(`${API_BASE_URL}/pipelines`, {
    credentials: "include",
    signal: signal ?? null,
  });

  if (!response.ok) {
    throw new Error("Could not load pipelines");
  }

  return (await response.json()) as PipelineDto[];
}

export function useDealsBoard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const dealsQuery = useQuery({
    queryFn: ({ signal }) =>
      fetchList<DealDto>("/deals", { page: 1, pageSize: BOARD_PAGE_SIZE }, { signal }),
    queryKey: dealsBoardKeys.deals,
  });

  const pipelinesQuery = useQuery({
    queryFn: ({ signal }) => fetchPipelines(signal),
    queryKey: dealsBoardKeys.pipelines,
  });

  const moveDealStage = useMutation({
    mutationFn: ({ dealId, toStageId }: MoveDealStageVariables) =>
      requestJson<DealDto>(
        `/deals/${encodeURIComponent(dealId)}/stage`,
        { stageId: toStageId },
        "POST",
      ),
    onMutate: async ({ dealId, toStageId }) => {
      await queryClient.cancelQueries({ queryKey: dealsBoardKeys.deals });
      const previous = queryClient.getQueryData<DealsBoardData>(dealsBoardKeys.deals);

      queryClient.setQueryData<DealsBoardData>(dealsBoardKeys.deals, (current) =>
        applyDealStageMove(current, dealId, toStageId),
      );

      return { previous };
    },
    onError: (error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(dealsBoardKeys.deals, context.previous);
      }
      toast(error instanceof Error ? error.message : "Could not move the deal.", "error");
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<DealsBoardData>(dealsBoardKeys.deals, (current) =>
        applyDealReplacement(current, updated),
      );
      toast(`${updated.title} moved.`, "success");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: dealsBoardKeys.deals });
    },
  });

  const createPipeline = useMutation({
    mutationFn: (name: string) => requestJson<PipelineDto>("/pipelines", { name }, "POST"),
    onSuccess: (created) => {
      toast(`Pipeline "${created.name}" created.`, "success");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: dealsBoardKeys.pipelines });
    },
  });

  return {
    createPipeline,
    deals: dealsQuery.data?.items ?? [],
    dealsError: dealsQuery.error
      ? dealsQuery.error instanceof Error
        ? dealsQuery.error.message
        : "Could not load deals. Refresh the page to try again."
      : null,
    isDealsLoading: dealsQuery.isPending,
    isFetching: dealsQuery.isFetching || pipelinesQuery.isFetching,
    isMoving: moveDealStage.isPending,
    isPipelinesLoading: pipelinesQuery.isPending,
    moveDealStage,
    pipelines: pipelinesQuery.data ?? [],
    pipelinesError: pipelinesQuery.error
      ? pipelinesQuery.error instanceof Error
        ? pipelinesQuery.error.message
        : "Could not load pipelines. Refresh the page to try again."
      : null,
    refresh: () => {
      void Promise.all([dealsQuery.refetch(), pipelinesQuery.refetch()]);
    },
    totalDeals: dealsQuery.data?.total ?? 0,
  };
}
