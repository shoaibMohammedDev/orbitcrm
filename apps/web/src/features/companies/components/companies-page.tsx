"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import type { CompanyDto } from "@orbitcrm/contracts";
import {
  Alert,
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

type CompaniesPageProps = {
  canManage: boolean;
  initialPage?: number;
  initialQ?: string;
  initialSort?: string;
};

export function CompaniesPage({
  canManage,
  initialPage,
  initialQ = "",
  initialSort = "",
}: CompaniesPageProps) {
  const list = usePaginatedList<CompanyDto>("/companies", {
    initialPage,
    initialQ,
    initialSort,
  });
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/companies`, {
        body: JSON.stringify({
          domain: domain.trim() || undefined,
          name: name.trim(),
          phone: phone.trim() || undefined,
        }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Could not create company");
      }

      setName("");
      setDomain("");
      setPhone("");
      list.refresh();
    } catch {
      setFormError("Could not create the company. Check the details and try again.");
    } finally {
      setSaving(false);
    }
  }

  const term = list.q.trim().toLowerCase();
  const visible = list.items.filter(
    (company) =>
      !term ||
      company.name.toLowerCase().includes(term) ||
      (company.domain ?? "").toLowerCase().includes(term) ||
      (company.phone ?? "").toLowerCase().includes(term),
  );

  return (
    <>
      <PageHeader
        description="Organizations your workspace works with."
        eyebrow="CRM"
        title="Companies"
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
              <FormField htmlFor="company-name" label="Company name" required>
                <Input
                  id="company-name"
                  onChange={(event) => setName(event.target.value)}
                  required
                  value={name}
                />
              </FormField>
              <FormField htmlFor="company-domain" label="Domain">
                <Input
                  id="company-domain"
                  onChange={(event) => setDomain(event.target.value)}
                  value={domain}
                />
              </FormField>
              <FormField htmlFor="company-phone" label="Phone">
                <Input
                  id="company-phone"
                  onChange={(event) => setPhone(event.target.value)}
                  value={phone}
                />
              </FormField>
              <div className="sm:col-span-3">
                <Button disabled={saving || name.trim().length === 0} type="submit">
                  {saving ? "Adding…" : "Add company"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-3">
        <Input
          aria-label="Search companies"
          className="max-w-xs"
          onChange={(event) => {
            list.setQ(event.target.value);
            list.setPage(1);
          }}
          placeholder="Search companies…"
          type="search"
          value={list.q}
        />
        <Select
          aria-label="Sort companies"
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
                <Button onClick={() => document.getElementById("company-name")?.focus()}>
                  Create your first company
                </Button>
              ) : undefined
            }
            description={
              term ? "No companies match your search." : "Add your first company to get started."
            }
            title={term ? "No matching companies" : "No companies"}
          />
        ) : (
          <>
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Domain</TableHead>
                    <TableHead>Phone</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((company) => (
                    <TableRow key={company.id}>
                      <TableCell>
                        <Link
                          className="font-medium text-brand-700 hover:underline"
                          href={`/companies/${company.id}`}
                        >
                          {company.name}
                        </Link>
                      </TableCell>
                      <TableCell>{company.domain ?? "—"}</TableCell>
                      <TableCell>{company.phone ?? "—"}</TableCell>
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
