"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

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

import { API_BASE_URL } from "@/lib/api-base-url";

export function DealsPage({ canManage, q = "" }: { canManage: boolean; q?: string }) {
  const [items, setItems] = useState<DealDto[]>([]);
  const [companies, setCompanies] = useState<CompanyDto[]>([]);
  const [pipelines, setPipelines] = useState<PipelineDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [companyId, setCompanyId] = useState("");
  const [stageId, setStageId] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [dealsResponse, companiesResponse, pipelinesResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/deals`, { credentials: "include" }),
        fetch(`${API_BASE_URL}/companies`, { credentials: "include" }),
        fetch(`${API_BASE_URL}/pipelines`, { credentials: "include" }),
      ]);

      if (!dealsResponse.ok || !companiesResponse.ok || !pipelinesResponse.ok) {
        throw new Error("Could not load CRM data");
      }

      setItems((await dealsResponse.json()) as DealDto[]);
      setCompanies((await companiesResponse.json()) as CompanyDto[]);
      setPipelines((await pipelinesResponse.json()) as PipelineDto[]);
      setError(null);
    } catch {
      setError("Could not load deals. Refresh the page to try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Stages from all pipelines are flattened for display but resolved by id, so a selected stage remains unambiguous.
  const stages = pipelines.flatMap((pipeline) => pipeline.stages);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);

    try {
      // Currency is normalized to uppercase for the API; amount stays a string
      // because the server stores it as Decimal(18,2).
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
      await load();
    } catch {
      setError("Could not create the deal. Check the details and try again.");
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
      await load();
    } else {
      setError("Could not update the deal status.");
    }
  }

  const companyName = (id: string | null) => companies.find((item) => item.id === id)?.name ?? "—";
  const stageName = (id: string | null) => stages.find((item) => item.id === id)?.name ?? "—";

  // The q parameter is applied client-side with the same substring matching the server uses, so deep links filter immediately.
  const term = q.trim().toLowerCase();
  const visible = term ? items.filter((deal) => deal.title.toLowerCase().includes(term)) : items;

  return (
    <>
      <PageHeader
        description="Commercial opportunities and their pipeline stage."
        eyebrow="CRM"
        title="Deals"
      />

      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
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

      <div className="mt-6">
        {loading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : visible.length === 0 ? (
          <EmptyState
            description={
              term ? "No deals match your search." : "Add your first deal to get started."
            }
            title={term ? "No matching deals" : "No deals"}
          />
        ) : (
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
                    <TableCell className="font-medium">{deal.title}</TableCell>
                    <TableCell>{companyName(deal.companyId)}</TableCell>
                    <TableCell>{stageName(deal.stageId)}</TableCell>
                    <TableCell>{`${deal.currency} ${deal.amount}`}</TableCell>
                    <TableCell>
                      {canManage ? (
                        <Select
                          aria-label={`Status for ${deal.title}`}
                          onChange={(e) => updateStatus(deal.id, e.target.value)}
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
        )}
      </div>
    </>
  );
}
