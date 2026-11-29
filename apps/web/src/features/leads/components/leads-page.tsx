"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { LEAD_STATUSES, type LeadDto, type LeadStatus } from "@orbitcrm/contracts";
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
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { usePaginatedList } from "@/lib/use-paginated-list";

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
  const list = usePaginatedList<LeadDto>("/leads", {
    initialPage,
    initialQ,
    initialSort,
    initialStatus,
  });
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [source, setSource] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);

    try {
      const response = await fetch(`${API_BASE_URL}/leads`, {
        body: JSON.stringify({
          email: email.trim(),
          name: name.trim(),
          phone: phone.trim() || undefined,
          source: source.trim() || undefined,
        }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Could not create lead");
      }

      setName("");
      setEmail("");
      setPhone("");
      setSource("");
      list.refresh();
    } catch {
      setFormError("Could not create the lead. Check the details and try again.");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id: string, status: LeadStatus) {
    const response = await fetch(`${API_BASE_URL}/leads/${id}`, {
      body: JSON.stringify({ status }),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "PATCH",
    });

    if (response.ok) {
      list.refresh();
    } else {
      setFormError("Could not update the lead status.");
    }
  }

  const term = list.q.trim().toLowerCase();
  const visible = list.items.filter(
    (lead) =>
      (!list.status || lead.status === list.status) &&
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
                <Button disabled={saving || !name.trim() || !email.trim()} type="submit">
                  {saving ? "Adding…" : "Add lead"}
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
            list.setQ(event.target.value);
            list.setPage(1);
          }}
          placeholder="Search leads…"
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
          {LEAD_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status.toLowerCase()}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Sort leads"
          onChange={(event) => {
            list.setSort(event.target.value);
            list.setPage(1);
          }}
          value={list.sort}
        >
          <option value="">Default order</option>
          <option value="name:asc">Name A–Z</option>
          <option value="updatedAt:desc">Recently updated</option>
        </Select>
      </div>

      <div className="mt-6">
        {list.loading ? (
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
              term || list.status
                ? "No leads match your filters."
                : "Add your first lead to get started."
            }
            title={term || list.status ? "No matching leads" : "No leads"}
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
                        <Link
                          className="text-brand-700 hover:underline"
                          href={`/leads/${lead.id}`}
                        >
                          {lead.name}
                        </Link>
                      </TableCell>
                      <TableCell>{lead.email}</TableCell>
                      <TableCell>{lead.source ?? "—"}</TableCell>
                      <TableCell>
                        {canManage ? (
                          <Select
                            aria-label={`Status for ${lead.name}`}
                            onChange={(event) =>
                              void updateStatus(lead.id, event.target.value as LeadStatus)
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
