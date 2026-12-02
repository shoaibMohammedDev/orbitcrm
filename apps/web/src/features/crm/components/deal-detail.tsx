"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import type {
  CompanyDto,
  ContactDto,
  DealDto,
  PipelineDto,
  PipelineStageDto,
} from "@orbitcrm/contracts";
import {
  Alert,
  Badge,
  Button,
  buttonVariants,
  EmptyState,
  PageHeader,
  Skeleton,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";
import { fetchList } from "@/lib/pagination";

import { ActivityTimeline } from "./activity-timeline";
import { type RecordLink, RecordFields, RelatedRecords } from "./record-fields";

export function DealDetail({ canManage, id }: { canManage: boolean; id: string }) {
  const [deal, setDeal] = useState<DealDto | null>(null);
  const [related, setRelated] = useState<RecordLink[]>([]);
  const [stageName, setStageName] = useState<string | null>(null);
  const [stages, setStages] = useState<PipelineStageDto[]>([]);
  const [targetStage, setTargetStage] = useState("");
  const [moving, setMoving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/deals/${id}`, { credentials: "include" });

      if (!response.ok) {
        throw new Error("Could not load deal");
      }

      const data = (await response.json()) as DealDto;
      setDeal(data);
      setError(null);

      const links: RecordLink[] = [];

      if (data.companyId) {
        const companyResponse = await fetch(`${API_BASE_URL}/companies/${data.companyId}`, {
          credentials: "include",
        });
        if (companyResponse.ok) {
          const company = (await companyResponse.json()) as CompanyDto;
          links.push({ href: `/companies/${company.id}`, label: `Company · ${company.name}` });
        }
      }

      const [contactsResult, pipelinesResponse] = await Promise.all([
        fetchList<ContactDto>("/contacts", { pageSize: 100 }),
        fetch(`${API_BASE_URL}/pipelines`, { credentials: "include" }),
      ]);

      if (data.companyId) {
        links.push(
          ...contactsResult.items
            .filter((contact) => contact.companyId === data.companyId)
            .map((contact) => ({
              href: `/contacts/${contact.id}`,
              label: `Contact · ${contact.name}`,
            })),
        );
      }

      if (pipelinesResponse.ok) {
        const pipelines = (await pipelinesResponse.json()) as PipelineDto[];
        const allStages = pipelines.flatMap((pipeline) => pipeline.stages);
        setStages(allStages);
        setStageName(allStages.find((item) => item.id === data.stageId)?.name ?? null);
      }

      setRelated(links);
    } catch {
      setError("Could not load this deal.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function moveStage() {
    if (!targetStage || !deal) {
      return;
    }

    setMoving(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/deals/${deal.id}/stage`, {
        body: JSON.stringify({ stageId: targetStage }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        const failure = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(failure?.message ?? "That stage change was rejected");
      }

      await load();
      setTargetStage("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not move this deal.");
    } finally {
      setMoving(false);
    }
  }

  if (loading) {
    return <Skeleton className="mt-6 h-64 rounded-xl" />;
  }

  if (!deal) {
    return (
      <>
        <PageHeader eyebrow="CRM" title="Deal not found" />
        {error ? (
          <Alert className="mt-6" role="alert" variant="danger">
            {error}
          </Alert>
        ) : null}
        <EmptyState
          action={
            <Link className={buttonVariants({ variant: "secondary" })} href="/deals">
              Back to deals
            </Link>
          }
          description="This deal may have been removed or you may not have access."
          title="Deal not found"
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        actions={
          <Link className={buttonVariants({ variant: "secondary" })} href="/deals">
            Back to deals
          </Link>
        }
        description={`${deal.currency} ${deal.amount}`}
        eyebrow="CRM · Deal"
        title={deal.title}
      />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      <RecordFields
        fields={[
          { label: "Status", value: <Badge variant="brand">{deal.status.toLowerCase()}</Badge> },
          { label: "Owner", value: deal.ownerId ?? "Unassigned" },
          { label: "Amount", value: `${deal.currency} ${deal.amount}` },
          { label: "Stage", value: stageName ?? "Default stage" },
          {
            label: "Company",
            value:
              related
                .find((link) => link.label.startsWith("Company ·"))
                ?.label.replace("Company · ", "") ?? "—",
          },
          { label: "Created", value: new Date(deal.createdAt).toLocaleString() },
          { label: "Last updated", value: new Date(deal.updatedAt).toLocaleString() },
        ]}
      />
      {canManage && stages.length > 0 ? (
        <div className="mt-6 max-w-lg rounded-xl border border-border bg-surface p-5">
          <h2 className="text-base font-semibold text-foreground">Move deal stage</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Allowed transitions are enforced by the API and recorded in the stage history.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <select
              aria-label="Target stage"
              className="h-10 rounded-lg border border-border bg-surface px-3 text-sm"
              onChange={(event) => setTargetStage(event.target.value)}
              value={targetStage}
            >
              <option value="">Choose a stage…</option>
              {stages
                .filter((stage) => stage.id !== deal.stageId)
                .map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {stage.name}
                  </option>
                ))}
            </select>
            <Button disabled={moving || !targetStage} onClick={moveStage}>
              {moving ? "Moving…" : "Move stage"}
            </Button>
          </div>
        </div>
      ) : null}
      <RelatedRecords links={related} title="Related company and contacts" />
      <ActivityTimeline
        canManage={canManage}
        entityId={deal.id}
        entityLabel={deal.title}
        linkField="dealId"
      />
    </>
  );
}
