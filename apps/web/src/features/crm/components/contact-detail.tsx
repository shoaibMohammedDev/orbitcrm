"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import type { CompanyDto, ContactDto, DealDto } from "@orbitcrm/contracts";
import { Alert, buttonVariants, EmptyState, PageHeader, Skeleton } from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";
import { fetchList } from "@/lib/pagination";

import { ActivityTimeline } from "./activity-timeline";
import { type RecordLink, RecordFields, RelatedRecords } from "./record-fields";

export function ContactDetail({ canManage, id }: { canManage: boolean; id: string }) {
  const [contact, setContact] = useState<ContactDto | null>(null);
  const [related, setRelated] = useState<RecordLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/contacts/${id}`, { credentials: "include" });

      if (!response.ok) {
        throw new Error("Could not load contact");
      }

      const data = (await response.json()) as ContactDto;
      setContact(data);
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

      const deals = await fetchList<DealDto>("/deals", {
        pageSize: 100,
        q: data.companyId ?? undefined,
      });
      const matches = data.companyId
        ? deals.items.filter((deal) => deal.companyId === data.companyId)
        : [];
      links.push(
        ...matches.map((deal) => ({
          href: `/deals/${deal.id}`,
          label: `Deal · ${deal.title}`,
        })),
      );
      setRelated(links);
    } catch {
      setError("Could not load this contact.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return <Skeleton className="mt-6 h-64 rounded-xl" />;
  }

  if (!contact) {
    return (
      <>
        <PageHeader eyebrow="CRM" title="Contact not found" />
        {error ? (
          <Alert className="mt-6" role="alert" variant="danger">
            {error}
          </Alert>
        ) : null}
        <EmptyState
          action={
            <Link className={buttonVariants({ variant: "secondary" })} href="/contacts">
              Back to contacts
            </Link>
          }
          description="This contact may have been removed or you may not have access."
          title="Contact not found"
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        actions={
          <Link className={buttonVariants({ variant: "secondary" })} href="/contacts">
            Back to contacts
          </Link>
        }
        description={contact.email}
        eyebrow="CRM · Contact"
        title={contact.name}
      />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      <RecordFields
        fields={[
          { label: "Owner", value: contact.createdById },
          { label: "Email", value: contact.email },
          { label: "Phone", value: contact.phone ?? "—" },
          {
            label: "Company",
            value:
              related
                .find((link) => link.label.startsWith("Company ·"))
                ?.label.replace("Company · ", "") ?? "—",
          },
          { label: "Created", value: new Date(contact.createdAt).toLocaleString() },
          { label: "Last updated", value: new Date(contact.updatedAt).toLocaleString() },
        ]}
      />
      <RelatedRecords links={related} title="Related company and deals" />
      <ActivityTimeline
        canManage={canManage}
        entityId={contact.id}
        entityLabel={contact.name}
        linkField="contactId"
      />
    </>
  );
}
