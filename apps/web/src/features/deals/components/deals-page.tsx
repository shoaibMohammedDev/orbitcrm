"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import {
  DEAL_STATUSES,
  type CompanyDto,
  type DealDto,
  type PipelineDto,
} from "@orbitcrm/contracts";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  FormField,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@orbitcrm/ui";

import { PaginationControls } from "@/components/shared/pagination-controls";
import { API_BASE_URL } from "@/lib/api-base-url";
import { DEFAULT_PAGE_SIZE, fetchList } from "@/lib/pagination";
import { usePaginatedList } from "@/lib/use-paginated-list";

type DealsPageProps = {
  canManage: boolean;
  initialPage?: number;
  initialQ?: string;
  initialSort?: string;
  initialStatus?: string;
};

export function DealsPage({
  canManage,
  initialPage,
  initialQ = "",
  initialSort = "",
  initialStatus = "",
}: DealsPageProps) {
  const list = usePaginatedList<DealDto>("/deals", {
    initialPage,
    initialQ,
    initialSort,
    initialStatus,
  });
  const [companies, setCompanies] = useState<CompanyDto[]>([]);
  const [pipelines, setPipelines] = useState<PipelineDto[]>([]);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [companyId, setCompanyId] = useState("");
  const [stageId, setStageId] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const [companiesResult, pipelinesResponse] = await Promise.all([
          fetchList<CompanyDto>("/companies", { pageSize: 100 }),
          fetch(`${API_BASE_URL}/pipelines`, { credentials: "include" }),
        ]);

        if (!pipelinesResponse.ok) {
          throw new Error("Could not load pipelines");
        }

        if (active) {
          setCompanies(companiesResult.items);
          setPipelines((await pipelinesResponse.json()) as PipelineDto[]);
        }
      } catch {
        if (active) {
          setCompanies([]);
          setPipelines([]);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const stages = pipelines.flatMap((pipeline) => pipeline.stages);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/deals`, {
        body: JSON.stringify({
          amount: amount.trim(),
          companyId: companyId || undefined,
          currency: currency.trim().toUpperCase(),
          stageId: stageId || undefined,
          title: title.trim(),
        }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Could not create deal");
      }

      setTitle("");
      setAmount("");
      setCompanyId("");
      setStageId("");
      list.refresh();
    } catch {
      setFormError("Could not create the deal. Check the details and try again.");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id: string, status: string) {
    const response = await fetch(`${API_BASE_URL}/deals/${id}`, {
      body: JSON.stringify({ status }),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "PATCH",
    });

    if (response.ok) {
      list.refresh();
    } else {
      setFormError("Could not update the deal status.");
    }
  }

  const companyName = (id: string | null) => companies.find((item) => item.id === id)?.name ?? "—";
  const stageName = (id: string | null) => stages.find((item) => item.id === id)?.name ?? "—";
  const term = list.q.trim().toLowerCase();
  const visible = list.items.filter(
    (deal) =>
      (!list.status || deal.status === list.status) &&
      (!term ||
        deal.title.toLowerCase().includes(term) ||
        companyName(deal.companyId).toLowerCase().includes(term)),
  );

  return (
    <>
      <PageHeader
        description="Commercial opportunities and their pipeline stage."
        eyebrow="CRM"
        title="Deals"
      />

      {list.error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {list.error}
        </Alert>
      ) : null}
      {formError ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {formError}
        </Alert>
      ) : null}

      {canManage ? (
        <Card className="mt-6">
          <CardContent className="p-5">
            <form className="grid gap-4 sm:grid-cols-3" onSubmit={handleCreate}>
              <FormField htmlFor="deal-title" label="Title" required>
                <Input
                  id="deal-title"
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  value={title}
                />
              </FormField>
              <FormField htmlFor="deal-amount" label="Amount" required>
                <Input
                  id="deal-amount"
                  inputMode="decimal"
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  required
                  value={amount}
                />
              </FormField>
              <FormField htmlFor="deal-currency" label="Currency" required>
                <Input
                  id="deal-currency"
                  maxLength={3}
                  onChange={(e) => setCurrency(e.target.value)}
                  required
                  value={currency}
                />
              </FormField>
              <FormField htmlFor="deal-company" label="Company">
                <Select
                  id="deal-company"
                  onChange={(e) => setCompanyId(e.target.value)}
                  value={companyId}
                >
                  <option value="">No company</option>
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.name}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField htmlFor="deal-stage" label="Stage">
                <Select
                  id="deal-stage"
                  onChange={(e) => setStageId(e.target.value)}
                  value={stageId}
                >
                  <option value="">Default stage</option>
                  {stages.map((stage) => (
                    <option key={stage.id} value={stage.id}>
                      {stage.name}
                    </option>
                  ))}
                </Select>
              </FormField>
              <div className="flex items-end">
                <Button disabled={saving || !title.trim() || !amount.trim()} type="submit">
                  {saving ? "Adding…" : "Add deal"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-3">
        <Input
          aria-label="Search deals"
          className="max-w-xs"
          onChange={(event) => {
            list.setQ(event.target.value);
            list.setPage(1);
          }}
          placeholder="Search deals…"
          type="search"
          value={list.q}
        />
        <Select
          aria-label="Filter by status"
          onChange={(event) => {
            list.setStatus(event.target.value);
            list.setPage(1);
          }}
          value={list.status}
        >
          <option value="">All statuses</option>
          {DEAL_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status.toLowerCase()}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Sort deals"
          onChange={(event) => {
            list.setSort(event.target.value);
            list.setPage(1);
          }}
          value={list.sort}
        >
          <option value="">Default order</option>
          <option value="title:asc">Title A–Z</option>
          <option value="updatedAt:desc">Recently updated</option>
        </Select>
      </div>

      <div className="mt-6">
        {list.loading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : visible.length === 0 ? (
          <EmptyState
            action={
              canManage && !term && !list.status ? (
                <Button onClick={() => document.getElementById("deal-title")?.focus()}>
                  Create your first deal
                </Button>
              ) : undefined
            }
            description={
              term || list.status ? "No deals match your filters." : "Add your first deal to get started."
            }
            title={term || list.status ? "No matching deals" : "No deals"}
          />
        ) : (
          <>
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Stage</TableHead>
                    <TableHead>Value</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((deal) => (
                    <TableRow key={deal.id}>
                      <TableCell className="font-medium">
                        <Link
                          className="text-brand-700 hover:underline"
                          href={`/deals/${deal.id}`}
                        >
                          {deal.title}
                        </Link>
                      </TableCell>
                      <TableCell>{companyName(deal.companyId)}</TableCell>
                      <TableCell>{stageName(deal.stageId)}</TableCell>
                      <TableCell>{`${deal.currency} ${deal.amount}`}</TableCell>
                      <TableCell>
                        {canManage ? (
                          <Select
                            aria-label={`Status for ${deal.title}`}
                            onChange={(e) => void updateStatus(deal.id, e.target.value)}
                            value={deal.status}
                          >
                            {DEAL_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {status.toLowerCase()}
                              </option>
                            ))}
                          </Select>
                        ) : (
                          <Badge variant="neutral">{deal.status.toLowerCase()}</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
            <PaginationControls
              onPageChange={list.setPage}
              page={list.page}
              pageSize={DEFAULT_PAGE_SIZE}
              total={list.total}
            />
          </>
        )}
      </div>
    </>
  );
}
