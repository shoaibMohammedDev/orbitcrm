"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { LEAD_STATUSES, type LeadStatus } from "@orbitcrm/contracts";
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
import { useLeads } from "@/hooks/use-leads";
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

  const term = leads.q.trim().toLowerCase();
  const visible = leads.items.filter(
    (lead) =>
      (!leads.status || lead.status === leads.status) &&
      (!term ||
        lead.name.toLowerCase().includes(term) ||
        lead.email.toLowerCase().includes(term) ||
        (lead.source ?? "").toLowerCase().includes(term)),
  );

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
          <span className="self-center text-sm text-slate-500" role="status">
            Refreshing…
          </span>
        ) : null}
      </div>

      <div className="mt-6">
        {leads.isLoading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : visible.length === 0 ? (
          <EmptyState
            action={
              canManage && !term ? (
                <Button onClick={() => document.getElementById("lead-name")?.focus()}>
                  Create your first lead
                </Button>
              ) : undefined
            }
            description={
              term || leads.status
                ? "No leads match your filters."
                : "Add your first lead to get started."
            }
            title={term || leads.status ? "No matching leads" : "No leads"}
          />
        ) : (
          <>
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((lead) => (
                    <TableRow key={lead.id}>
                      <TableCell className="font-medium">
                        <Link className="text-brand-700 hover:underline" href={`/leads/${lead.id}`}>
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
    </>
  );
}
