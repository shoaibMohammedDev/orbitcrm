"use client";

import type { CreateLeadInput, LeadDto, LeadStatus, PaginatedResponse } from "@orbitcrm/contracts";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { useToast } from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";
import { DEFAULT_PAGE_SIZE, fetchList, syncListParams } from "@/lib/pagination";

type LeadListData = PaginatedResponse<LeadDto>;

export type LeadsListParams = {
  page: number;
  pageSize: number;
  q: string;
  sort: string;
  status: string;
};

export type UseLeadsOptions = {
  initialPage?: number | undefined;
  initialQ?: string | undefined;
  initialSort?: string | undefined;
  initialStatus?: string | undefined;
  pageSize?: number | undefined;
};

export type UpdateLeadStatusVariables = {
  id: string;
  status: LeadStatus;
};

type ListSnapshot = [QueryKey, LeadListData | undefined][];

type CreateContext = {
  previous: ListSnapshot;
  tempId: string | null;
};

type StatusContext = {
  previous: ListSnapshot;
};

export const leadsKeys = {
  all: ["leads"] as const,
  lists: () => [...leadsKeys.all, "list"] as const,
  list: (params: LeadsListParams) => [...leadsKeys.lists(), params] as const,
};

async function requestJson<T>(path: string, body: unknown, method: "POST" | "PATCH"): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    body: JSON.stringify(body),
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    method,
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    payload = undefined;
  }

  if (!response.ok) {
    const message =
      typeof payload === "object" &&
      payload !== null &&
      "message" in payload &&
      typeof payload.message === "string"
        ? payload.message
        : `Request failed (${response.status})`;
    throw new Error(message);
  }

  return payload as T;
}

function restoreLists(queryClient: QueryClient, previous: ListSnapshot): void {
  for (const [key, data] of previous) {
    queryClient.setQueryData(key, data);
  }
}

function canInsertOptimistically(params: LeadsListParams, input: CreateLeadInput): boolean {
  if (params.page !== 1 || params.q.trim() || params.status) {
    return false;
  }

  const supportedSort =
    params.sort === "" || params.sort === "createdAt:desc" || params.sort === "updatedAt:desc";
  if (!supportedSort) {
    return false;
  }

  return Boolean(input.name.trim() && input.email.trim());
}

function makeOptimisticLead(input: CreateLeadInput, id: string): LeadDto {
  const timestamp = new Date().toISOString();

  return {
    createdAt: timestamp,
    createdById: "",
    email: input.email,
    id,
    name: input.name,
    ownerId: null,
    phone: input.phone ?? null,
    source: input.source ?? null,
    status: "NEW",
    updatedAt: timestamp,
    workspaceId: "",
  };
}

export function useLeads(options: UseLeadsOptions = {}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const pageSize = options.pageSize ?? DEFAULT_PAGE_SIZE;

  const [page, setPage] = useState(options.initialPage ?? 1);
  const [q, setQ] = useState(options.initialQ ?? "");
  const [status, setStatus] = useState(options.initialStatus ?? "");
  const [sort, setSort] = useState(options.initialSort ?? "");
  const [term, setTerm] = useState(options.initialQ ?? "");

  useEffect(() => {
    const timer = setTimeout(() => setTerm(q), 250);
    return () => clearTimeout(timer);
  }, [q]);

  const params = useMemo<LeadsListParams>(
    () => ({ page, pageSize, q: term, sort, status }),
    [page, pageSize, term, sort, status],
  );

  useEffect(() => {
    syncListParams(params);
  }, [params]);

  const listQuery = useQuery({
    queryFn: ({ signal }) => fetchList<LeadDto>("/leads", params, { signal }),
    queryKey: leadsKeys.list(params),
    placeholderData: keepPreviousData,
  });

  const createLead = useMutation({
    mutationFn: (input: CreateLeadInput) => requestJson<LeadDto>("/leads", input, "POST"),
    onMutate: async (input): Promise<CreateContext> => {
      await queryClient.cancelQueries({ queryKey: leadsKeys.lists() });
      const previous = queryClient.getQueriesData<LeadListData>({
        queryKey: leadsKeys.lists(),
      });
      const tempId = canInsertOptimistically(params, input)
        ? `optimistic-${crypto.randomUUID()}`
        : null;

      if (tempId) {
        const optimisticLead = makeOptimisticLead(input, tempId);
        queryClient.setQueryData<LeadListData>(leadsKeys.list(params), (current) =>
          current
            ? {
                ...current,
                items: [optimisticLead, ...current.items].slice(0, current.pageSize),
                total: current.total + 1,
              }
            : current,
        );
      }

      return { previous, tempId };
    },
    onError: (error, _input, context) => {
      if (context) {
        restoreLists(queryClient, context.previous);
      }
      toast(error instanceof Error ? error.message : "Could not create the lead.", "error");
    },
    onSuccess: (created, _input, context) => {
      if (context?.tempId) {
        queryClient.setQueryData<LeadListData>(leadsKeys.list(params), (current) =>
          current
            ? {
                ...current,
                items: current.items.map((lead) => (lead.id === context.tempId ? created : lead)),
              }
            : current,
        );
      }
      toast(`${created.name} was added to leads.`, "success");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: leadsKeys.lists() });
    },
  });

  const updateLeadStatus = useMutation({
    mutationFn: ({ id, status }: UpdateLeadStatusVariables) =>
      requestJson<LeadDto>(`/leads/${encodeURIComponent(id)}`, { status }, "PATCH"),
    onMutate: async ({ id, status }): Promise<StatusContext> => {
      await queryClient.cancelQueries({ queryKey: leadsKeys.lists() });
      const previous = queryClient.getQueriesData<LeadListData>({
        queryKey: leadsKeys.lists(),
      });

      queryClient.setQueriesData<LeadListData>({ queryKey: leadsKeys.lists() }, (current) =>
        current
          ? {
              ...current,
              items: current.items.map((lead) => (lead.id === id ? { ...lead, status } : lead)),
            }
          : current,
      );

      return { previous };
    },
    onError: (error, _variables, context) => {
      if (context) {
        restoreLists(queryClient, context.previous);
      }
      toast(error instanceof Error ? error.message : "Could not update the lead.", "error");
    },
    onSuccess: (updated) => {
      toast(`${updated.name} is now ${updated.status.toLowerCase()}.`, "success");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: leadsKeys.lists() });
    },
  });

  const total = listQuery.data?.total ?? 0;

  return {
    createLead,
    error: listQuery.error
      ? listQuery.error instanceof Error
        ? listQuery.error.message
        : "Could not load leads. Refresh the page to try again."
      : null,
    isCreating: createLead.isPending,
    isFetching: listQuery.isFetching,
    isLoading: listQuery.isPending,
    isUpdating: updateLeadStatus.isPending,
    items: listQuery.data?.items ?? [],
    page,
    q,
    refresh: () => void listQuery.refetch(),
    setPage,
    setQ,
    setSort,
    setStatus,
    sort,
    status,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    updateLeadStatus,
  };
}
