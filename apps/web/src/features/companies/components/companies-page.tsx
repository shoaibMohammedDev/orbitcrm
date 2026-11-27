"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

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
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

export function CompaniesPage({ canManage, q = "" }: { canManage: boolean; q?: string }) {
  const [items, setItems] = useState<CompanyDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/companies`, { credentials: "include" });

      if (!response.ok) {
        throw new Error("Could not load companies");
      }

      setItems((await response.json()) as CompanyDto[]);
      setError(null);
    } catch {
      setError("Could not load companies. Refresh the page to try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);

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
      await load();
    } catch {
      setError("Could not create the company. Check the details and try again.");
    } finally {
      setSaving(false);
    }
  }

  const term = q.trim().toLowerCase();
  const visible = term
    ? items.filter(
        (company) =>
          company.name.toLowerCase().includes(term) ||
          (company.domain ?? "").toLowerCase().includes(term) ||
          (company.phone ?? "").toLowerCase().includes(term),
      )
    : items;

  return (
    <>
      <PageHeader
        description="Organizations your workspace works with."
        eyebrow="CRM"
        title="Companies"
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

      <div className="mt-6">
        {loading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : visible.length === 0 ? (
          <EmptyState
            description={
              term ? "No companies match your search." : "Add your first company to get started."
            }
            title={term ? "No matching companies" : "No companies"}
          />
        ) : (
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
        )}
      </div>
    </>
  );
}
