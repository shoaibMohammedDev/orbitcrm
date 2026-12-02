"use client";

import { useCallback, useEffect, useState } from "react";

import type { DuplicateCandidateDto } from "@orbitcrm/contracts";
import {
  Alert,
  Button,
  Card,
  CardContent,
  EmptyState,
  FormField,
  PageHeader,
  Select,
  Skeleton,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

type Option = { id: string; label: string };

export function DuplicatesPage({ canManage }: { canManage: boolean }) {
  const [entityType, setEntityType] = useState("lead");
  const [items, setItems] = useState<DuplicateCandidateDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selected, setSelected] = useState<DuplicateCandidateDto | null>(null);
  const [options, setOptions] = useState<Option[]>([]);
  const [primaryId, setPrimaryId] = useState("");
  const [merging, setMerging] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/duplicates?entityType=${entityType}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("load failed");
      setItems((await response.json()) as DuplicateCandidateDto[]);
    } catch {
      setError("Could not load duplicate candidates.");
    } finally {
      setLoading(false);
    }
  }, [entityType]);

  useEffect(() => {
    void load();
  }, [load]);

  async function review(candidate: DuplicateCandidateDto) {
    setError(null);
    setSuccess(null);
    setSelected(candidate);

    try {
      const segment = entityType === "company" ? "companies" : `${entityType}s`;
      const response = await fetch(`${API_BASE_URL}/${segment}?page=1&pageSize=100`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("load failed");
      const body = (await response.json()) as
        | { id: string; name?: string; email?: string; title?: string }[]
        | { items?: { id: string; name?: string; email?: string; title?: string }[] };
      const records = Array.isArray(body) ? body : (body.items ?? []);
      const available = records
        .filter((record) => record.id !== candidate.recordId)
        .map((record) => ({
          id: record.id,
          label: record.name ?? record.title ?? record.email ?? record.id,
        }));
      setOptions(available);
      setPrimaryId(available[0]?.id ?? "");
    } catch {
      setError("Could not load records for comparison.");
    }
  }

  async function merge() {
    if (!selected || !primaryId) return;

    setMerging(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/duplicates/merge`, {
        body: JSON.stringify({
          entityType,
          primaryId,
          secondaryId: selected.recordId,
        }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("merge failed");
      }

      setSuccess("Records merged. An audit snapshot was recorded.");
      setSelected(null);
      await load();
    } catch {
      setError("Could not merge these records. Please try again.");
    } finally {
      setMerging(false);
    }
  }

  return (
    <>
      <PageHeader
        description="Review possible duplicate records before merging."
        eyebrow="Reporting"
        title="Duplicates"
      />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      {success ? (
        <Alert className="mt-6" variant="success">
          {success}
        </Alert>
      ) : null}

      <div className="mt-6 max-w-xs">
        <Select
          aria-label="Entity type"
          onChange={(event) => {
            setEntityType(event.target.value);
            setSelected(null);
          }}
          value={entityType}
        >
          <option value="lead">Leads</option>
          <option value="company">Companies</option>
          <option value="contact">Contacts</option>
        </Select>
      </div>

      <div className="mt-6 space-y-3">
        {loading ? (
          <Skeleton className="h-32 rounded-xl" />
        ) : items.length === 0 ? (
          <EmptyState description="No duplicate candidates found." title="No duplicates" />
        ) : (
          items.map((item) => (
            <Card key={item.recordId}>
              <CardContent className="flex items-center justify-between gap-4 p-5">
                <div>
                  <p className="text-sm font-semibold text-foreground">{item.summary}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Matched on {item.matchedOn}</p>
                </div>
                {canManage ? (
                  <Button onClick={() => review(item)} variant="secondary">
                    Review
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {selected && canManage ? (
        <Card className="mt-6 border-amber-300">
          <CardContent className="space-y-4 p-5">
            <div>
              <h2 className="text-base font-semibold text-foreground">Merge duplicate</h2>
              <Alert className="mt-3" variant="warning">
                The secondary record (&ldquo;{selected.summary}&rdquo;) will be permanently deleted.
                Its details are stored in the audit snapshot. This action cannot be undone.
              </Alert>
            </div>
            {options.length > 0 ? (
              <FormField htmlFor="primary-record" label="Keep this record (primary)" required>
                <Select
                  id="primary-record"
                  onChange={(event) => setPrimaryId(event.target.value)}
                  value={primaryId}
                >
                  {options.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </FormField>
            ) : (
              <Alert variant="info">No other records are available to keep.</Alert>
            )}
            <div className="flex gap-2">
              <Button disabled={merging || !primaryId} onClick={merge} variant="danger">
                {merging ? "Merging…" : "Merge records"}
              </Button>
              <Button onClick={() => setSelected(null)} variant="ghost">
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </>
  );
}
