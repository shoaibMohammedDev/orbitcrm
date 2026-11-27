"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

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

import { API_BASE_URL } from "@/lib/api-base-url";

export function LeadsPage({ canManage, q = "" }: { canManage: boolean; q?: string }) {
  const [items, setItems] = useState<LeadDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [source, setSource] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/leads`, { credentials: "include" });

      if (!response.ok) {
        throw new Error("Could not load leads");
      }

      setItems((await response.json()) as LeadDto[]);
      setError(null);
    } catch {
      setError("Could not load leads. Refresh the page to try again.");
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
      await load();
    } catch {
      setError("Could not create the lead. Check the details and try again.");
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
      await load();
    } else {
      setError("Could not update the lead status.");
    }
  }

  // The q parameter is applied client-side with the same substring matching the server uses, so deep links filter immediately.
  const term = q.trim().toLowerCase();
  const visible = term
    ? items.filter(
        (lead) =>
          lead.name.toLowerCase().includes(term) ||
          lead.email.toLowerCase().includes(term) ||
          (lead.source ?? "").toLowerCase().includes(term),
      )
    : items;

  return (
    <>
      <PageHeader
        description="Potential customers and their qualification status."
        eyebrow="CRM"
        title="Leads"
      />

      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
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

      <div className="mt-6">
        {loading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : visible.length === 0 ? (
          <EmptyState
            description={
              term ? "No leads match your search." : "Add your first lead to get started."
            }
            title={term ? "No matching leads" : "No leads"}
          />
        ) : (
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
                    <TableCell className="font-medium">{lead.name}</TableCell>
                    <TableCell>{lead.email}</TableCell>
                    <TableCell>{lead.source ?? "—"}</TableCell>
                    <TableCell>
                      {canManage ? (
                        <Select
                          aria-label={`Status for ${lead.name}`}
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
        )}
      </div>
    </>
  );
}
