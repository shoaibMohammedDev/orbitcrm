"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import type { CompanyDto, ContactDto, DealDto } from "@orbitcrm/contracts";
import {
  Alert,
  Button,
  Card,
  CardContent,
  FormField,
  Input,
  PageHeader,
  Skeleton,
} from "@orbitcrm/ui";

import { ActivityTimeline } from "@/features/crm/components/activity-timeline";
import { type RecordLink, RelatedRecords } from "@/features/crm/components/record-fields";
import { API_BASE_URL } from "@/lib/api-base-url";
import { fetchList } from "@/lib/pagination";

export function CompanyDetail({ canManage, id }: { canManage: boolean; id: string }) {
  const [company, setCompany] = useState<CompanyDto | null>(null);
  const [related, setRelated] = useState<RecordLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/companies/${id}`, { credentials: "include" });

      if (!response.ok) {
        throw new Error("Could not load company");
      }

      const data = (await response.json()) as CompanyDto;
      setCompany(data);
      setName(data.name);
      setDomain(data.domain ?? "");
      setPhone(data.phone ?? "");
      setError(null);

      const [contacts, deals] = await Promise.all([
        fetchList<ContactDto>("/contacts", { pageSize: 100 }),
        fetchList<DealDto>("/deals", { pageSize: 100 }),
      ]);
      setRelated([
        ...contacts.items
          .filter((contact) => contact.companyId === data.id)
          .map((contact) => ({
            href: `/contacts/${contact.id}`,
            label: `Contact · ${contact.name}`,
          })),
        ...deals.items
          .filter((deal) => deal.companyId === data.id)
          .map((deal) => ({ href: `/deals/${deal.id}`, label: `Deal · ${deal.title}` })),
      ]);
    } catch {
      setError("Could not load this company.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setSaved(false);

    try {
      const response = await fetch(`${API_BASE_URL}/companies/${id}`, {
        body: JSON.stringify({
          domain: domain.trim() || null,
          name: name.trim(),
          phone: phone.trim() || null,
        }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });

      if (!response.ok) {
        throw new Error("Could not save company");
      }

      setSaved(true);
      await load();
    } catch {
      setError("Could not save the company.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <Skeleton className="mt-6 h-64 rounded-xl" />;
  }

  if (!company) {
    return (
      <>
        <PageHeader eyebrow="CRM" title="Company not found" />
        {error ? (
          <Alert className="mt-6" role="alert" variant="danger">
            {error}
          </Alert>
        ) : null}
        <Link className="mt-6 inline-block text-brand-700 hover:underline" href="/companies">
          Back to companies
        </Link>
      </>
    );
  }

  return (
    <>
      <PageHeader
        description={company.domain ?? "Company details"}
        eyebrow="CRM"
        title={company.name}
      />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      {saved ? (
        <Alert className="mt-6" variant="success">
          Changes saved.
        </Alert>
      ) : null}
      {canManage ? (
        <Card className="mt-6 max-w-xl">
          <CardContent className="p-5">
            <form className="space-y-4" onSubmit={handleSave}>
              <FormField htmlFor="edit-company-name" label="Company name" required>
                <Input
                  id="edit-company-name"
                  onChange={(event) => setName(event.target.value)}
                  required
                  value={name}
                />
              </FormField>
              <FormField htmlFor="edit-company-domain" label="Domain">
                <Input
                  id="edit-company-domain"
                  onChange={(event) => setDomain(event.target.value)}
                  value={domain}
                />
              </FormField>
              <FormField htmlFor="edit-company-phone" label="Phone">
                <Input
                  id="edit-company-phone"
                  onChange={(event) => setPhone(event.target.value)}
                  value={phone}
                />
              </FormField>
              <Button disabled={saving} type="submit">
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
      <RelatedRecords links={related} title="Related contacts and deals" />
      <ActivityTimeline
        canManage={canManage}
        entityId={company.id}
        entityLabel={company.name}
        linkField="companyId"
      />
      <Link className="mt-6 inline-block text-brand-700 hover:underline" href="/companies">
        Back to companies
      </Link>
    </>
  );
}
