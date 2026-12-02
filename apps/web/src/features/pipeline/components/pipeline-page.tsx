"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import type { PipelineDto } from "@orbitcrm/contracts";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  FormField,
  Input,
  PageHeader,
  Skeleton,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

export function PipelinePage({ canManage }: { canManage: boolean }) {
  const [pipelines, setPipelines] = useState<PipelineDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/pipelines`, { credentials: "include" });

      if (!response.ok) {
        throw new Error("Could not load pipelines");
      }

      setPipelines((await response.json()) as PipelineDto[]);
      setError(null);
    } catch {
      setError("Could not load pipelines. Refresh the page to try again.");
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
      const response = await fetch(`${API_BASE_URL}/pipelines`, {
        body: JSON.stringify({ name: name.trim() }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Could not create pipeline");
      }

      setName("");
      await load();
    } catch {
      setError("Could not create the pipeline.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        description="Read-only view of sales processes and their ordered stages."
        eyebrow="CRM"
        title="Pipeline"
      />

      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}

      {canManage ? (
        <Card className="mt-6">
          <CardContent className="p-5">
            <form className="flex flex-wrap items-end gap-3" onSubmit={handleCreate}>
              <FormField htmlFor="pipeline-name" label="New pipeline" required>
                <Input
                  id="pipeline-name"
                  onChange={(event) => setName(event.target.value)}
                  required
                  value={name}
                />
              </FormField>
              <Button disabled={saving || name.trim().length === 0} type="submit">
                {saving ? "Adding…" : "Add pipeline"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="mt-6 space-y-4">
        {loading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : pipelines.length === 0 ? (
          <Alert variant="info">No pipelines are configured yet.</Alert>
        ) : (
          pipelines.map((pipeline) => (
            <Card key={pipeline.id}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-semibold text-foreground">{pipeline.name}</h2>
                  {pipeline.isDefault ? <Badge variant="success">Default</Badge> : null}
                </div>
                <ol className="mt-4 grid gap-2 sm:grid-cols-5">
                  {pipeline.stages.map((stage) => (
                    <li
                      className="rounded-lg border border-border bg-surface-muted p-3 text-sm"
                      key={stage.id}
                    >
                      <span className="text-xs text-muted-foreground">{stage.position}</span>
                      <p className="font-medium text-foreground">{stage.name}</p>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </>
  );
}
