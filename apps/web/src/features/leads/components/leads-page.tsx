"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import { LEAD_STATUSES, type BulkActionResult, type LeadStatus } from "@orbitcrm/contracts";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  Checkbox,
  ConfirmDialog,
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
  useToast,
} from "@orbitcrm/ui";

import { PaginationControls } from "@/components/shared/pagination-controls";
import { useLeads } from "@/hooks/use-leads";
import { API_BASE_URL } from "@/lib/api-base-url";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";

type LeadsPageProps = {
  canManage: boolean;
  initialPage?: number;
  initialQ?: string;
  initialSort?: string;
  initialStatus?: string;
};

export function LeadsPage({
  canManage,
  initialPage,
  initialQ = "",
  initialSort = "",
  initialStatus = "",
}: LeadsPageProps) {
  const leads = useLeads({ initialPage, initialQ, initialSort, initialStatus });
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [source, setSource] = useState("");
  const { toast } = useToast();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [leads.page, leads.q, leads.status]);

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    leads.createLead.mutate(
      {
        email: email.trim(),
        name: name.trim(),
        phone: phone.trim() || undefined,
        source: source.trim() || undefined,
      },
      {
        onSuccess: () => {
          setName("");
          setEmail("");
          setPhone("");
          setSource("");
        },
      },
    );
  }

  function updateStatus(id: string, status: LeadStatus) {
    leads.updateLeadStatus.mutate({ id, status });
  }

  const allSelected = leads.items.length > 0 && selectedIds.size === leads.items.length;

  function toggleAll() {
    setSelectedIds(allSelected ? new Set() : new Set(leads.items.map((lead) => lead.id)));
  }

  function toggleOne(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  async function runBulk(action: "archive" | "delete") {
    setBulkBusy(true);
    try {
      const response = await fetch(`${API_BASE_URL}/leads/bulk`, {
        body: JSON.stringify({ action, ids: Array.from(selectedIds) }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Bulk action failed.");
      }

      const result = (await response.json()) as BulkActionResult;
      const skipped = selectedIds.size - result.affected;
      toast(
        `${result.affected} lead(s) ${action === "delete" ? "deleted" : "archived"}${
          skipped > 0 ? `; ${skipped} skipped` : ""
        }.`,
        skipped > 0 ? "info" : "success",
      );
      setSelectedIds(new Set());
      leads.refresh();
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "Bulk action failed.", "error");
    } finally {
      setBulkBusy(false);
      setConfirmDelete(false);
    }
  }

  // The API is authoritative for filtering and pagination; never re-filter the returned page.
  const hasFilters = Boolean(leads.q.trim() || leads.status);

  return (
    <>
      <PageHeader
        description="Potential customers and their qualification status."
        eyebrow="CRM"
        title="Leads"
      />

      {leads.error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {leads.error}
        </Alert>
      ) : null}
      {leads.createLead.error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {leads.createLead.error.message}
        </Alert>
      ) : null}
      {leads.updateLeadStatus.error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {leads.updateLeadStatus.error.message}
        </Alert>
      ) : null}

      {canManage ? (
        <Card className="mt-6">
          <CardContent className="p-5">
            <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleCreate}>
              <FormField htmlFor="lead-name" label="Name" required>
                <Input
                  id="lead-name"
                  onChange={(e) => setName(e.target.value)}
                  required
                  value={name}
                />
              </FormField>
              <FormField htmlFor="lead-email" label="Email" required>
                <Input
                  id="lead-email"
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  type="email"
                  value={email}
                />
              </FormField>
              <FormField htmlFor="lead-phone" label="Phone">
                <Input id="lead-phone" onChange={(e) => setPhone(e.target.value)} value={phone} />
              </FormField>
              <FormField htmlFor="lead-source" label="Source">
                <Input
                  id="lead-source"
                  onChange={(e) => setSource(e.target.value)}
                  value={source}
                />
              </FormField>
              <div className="sm:col-span-2">
                <Button disabled={leads.isCreating || !name.trim() || !email.trim()} type="submit">
                  {leads.isCreating ? "Adding…" : "Add lead"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-3">
        <Input
          aria-label="Search leads"
          className="max-w-xs"
          onChange={(event) => {
            leads.setQ(event.target.value);
            leads.setPage(1);
          }}
          placeholder="Search leads…"
          type="search"
          value={leads.q}
        />
        <Select
          aria-label="Filter by status"
          onChange={(event) => {
            leads.setStatus(event.target.value);
            leads.setPage(1);
          }}
          value={leads.status}
        >
          <option value="">All statuses</option>
          {LEAD_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status.toLowerCase()}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Sort leads"
          onChange={(event) => {
            leads.setSort(event.target.value);
            leads.setPage(1);
          }}
          value={leads.sort}
        >
          <option value="">Default order</option>
          <option value="name:asc">Name A–Z</option>
          <option value="updatedAt:desc">Recently updated</option>
        </Select>
        {leads.isFetching && !leads.isLoading ? (
          <span className="self-center text-sm text-muted-foreground" role="status">
            Refreshing…
          </span>
        ) : null}
      </div>

      {canManage && selectedIds.size > 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2">
          <span className="text-sm font-medium text-foreground">{selectedIds.size} selected</span>
          <Button
            disabled={bulkBusy}
            onClick={() => void runBulk("archive")}
            size="sm"
            variant="secondary"
          >
            Archive
          </Button>
          <Button
            disabled={bulkBusy}
            onClick={() => setConfirmDelete(true)}
            size="sm"
            variant="danger"
          >
            Delete
          </Button>
          <Button
            disabled={bulkBusy}
            onClick={() => setSelectedIds(new Set())}
            size="sm"
            variant="ghost"
          >
            Clear
          </Button>
        </div>
      ) : null}

      <div className="mt-6">
        {leads.isLoading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : leads.items.length === 0 ? (
          <EmptyState
            action={
              canManage && !hasFilters ? (
                <Button onClick={() => document.getElementById("lead-name")?.focus()}>
                  Create your first lead
                </Button>
              ) : undefined
            }
            description={
              hasFilters ? "No leads match your filters." : "Add your first lead to get started."
            }
            title={hasFilters ? "No matching leads" : "No leads"}
          />
        ) : (
          <>
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        aria-label="Select all leads on this page"
                        checked={allSelected}
                        onChange={toggleAll}
                      />
                    </TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leads.items.map((lead) => (
                    <TableRow key={lead.id}>
                      <TableCell>
                        <Checkbox
                          aria-label={`Select ${lead.name}`}
                          checked={selectedIds.has(lead.id)}
                          onChange={() => toggleOne(lead.id)}
                        />
                      </TableCell>
                      <TableCell className="font-medium">
                        <Link className="text-primary hover:underline" href={`/leads/${lead.id}`}>
                          {lead.name}
                        </Link>
                      </TableCell>
                      <TableCell>{lead.email}</TableCell>
                      <TableCell>{lead.source ?? "—"}</TableCell>
                      <TableCell>
                        {canManage ? (
                          <Select
                            aria-label={`Status for ${lead.name}`}
                            disabled={
                              leads.isUpdating && leads.updateLeadStatus.variables?.id === lead.id
                            }
                            onChange={(event) =>
                              updateStatus(lead.id, event.target.value as LeadStatus)
                            }
                            value={lead.status}
                          >
                            {LEAD_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {status.toLowerCase()}
                              </option>
                            ))}
                          </Select>
                        ) : (
                          <Badge variant="neutral">{lead.status.toLowerCase()}</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
            <PaginationControls
              onPageChange={leads.setPage}
              page={leads.page}
              pageSize={DEFAULT_PAGE_SIZE}
              total={leads.total}
            />
          </>
        )}
      </div>

      <ConfirmDialog
        busy={bulkBusy}
        confirmLabel={`Delete ${selectedIds.size} lead(s)`}
        description="Selected leads and their activity links will be permanently deleted. This cannot be undone."
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void runBulk("delete")}
        open={confirmDelete}
        title="Delete selected leads?"
        variant="danger"
      />
    </>
  );
}
