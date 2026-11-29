"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import type { ContactDto, LeadDto } from "@orbitcrm/contracts";
import { Alert, Badge, buttonVariants, EmptyState, PageHeader, Skeleton } from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";
import { fetchList } from "@/lib/pagination";

import { ActivityTimeline } from "./activity-timeline";
import { RecordFields, RelatedRecords } from "./record-fields";

export function LeadDetail({ canManage, id }: { canManage: boolean; id: string }) {
  const [lead, setLead] = useState<LeadDto | null>(null);
  const [related, setRelated] = useState<ContactDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/leads/${id}`, { credentials: "include" });

      if (!response.ok) {
        throw new Error("Could not load lead");
      }

      const data = (await response.json()) as LeadDto;
      setLead(data);
      setError(null);

      const contacts = await fetchList<ContactDto>("/contacts", {
        pageSize: 50,
        q: data.email,
      });
      setRelated(contacts.items.filter((contact) => contact.email === data.email));
    } catch {
      setError("Could not load this lead.");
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

  if (!lead) {
    return (
      <>
        <PageHeader eyebrow="CRM" title="Lead not found" />
        {error ? (
          <Alert className="mt-6" role="alert" variant="danger">
            {error}
          </Alert>
        ) : null}
        <EmptyState
          action={
            <Link className={buttonVariants({ variant: "secondary" })} href="/leads">
              Back to leads
            </Link>
          }
          description="This lead may have been removed or you may not have access."
          title="Lead not found"
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        actions={
          <Link className={buttonVariants({ variant: "secondary" })} href="/leads">
            Back to leads
          </Link>
        }
        description={lead.email}
        eyebrow="CRM · Lead"
        title={lead.name}
      />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      <RecordFields
        fields={[
          { label: "Status", value: <Badge variant="brand">{lead.status.toLowerCase()}</Badge> },
          { label: "Owner", value: lead.ownerId ?? "Unassigned" },
          { label: "Email", value: lead.email },
          { label: "Phone", value: lead.phone ?? "—" },
          { label: "Source", value: lead.source ?? "—" },
          { label: "Created", value: new Date(lead.createdAt).toLocaleString() },
          { label: "Last updated", value: new Date(lead.updatedAt).toLocaleString() },
        ]}
      />
      <RelatedRecords
        links={related.map((contact) => ({
          href: `/contacts/${contact.id}`,
          label: `Contact · ${contact.name}`,
        }))}
        title="Related contacts"
      />
      <ActivityTimeline
        canManage={canManage}
        entityId={lead.id}
        entityLabel={lead.name}
        linkField="subject"
      />
    </>
  );
}
