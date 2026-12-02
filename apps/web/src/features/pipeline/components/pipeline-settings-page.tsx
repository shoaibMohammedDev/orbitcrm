"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import type { PipelineDto } from "@orbitcrm/contracts";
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

import { API_BASE_URL } from "@/lib/api-base-url";

export function PipelineSettingsPage({ canManage }: { canManage: boolean }) {
  const [items, setItems] = useState<PipelineDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/pipelines`, { credentials: "include" });
      if (!response.ok) throw new Error("load failed");
      setItems((await response.json()) as PipelineDto[]);
    } catch {
      setError("Could not load pipelines.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = await fetch(`${API_BASE_URL}/pipelines`, {
      body: JSON.stringify({ name: name.trim() }),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    if (response.ok) {
      setName("");
      await load();
    } else setError("Could not create the pipeline.");
  }

  return (
    <>
      <PageHeader
        description="Pipelines and their default stages. Stage editing and reordering are not available in the UI yet."
        eyebrow="Workspace"
        title="Pipeline settings"
      />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      {canManage ? (
        <Card className="mt-6">
          <CardContent className="p-5">
            <form className="flex flex-wrap items-end gap-3" onSubmit={create}>
              <FormField htmlFor="new-pipeline" label="New pipeline" required>
                <Input
                  id="new-pipeline"
                  onChange={(e) => setName(e.target.value)}
                  required
                  value={name}
                />
              </FormField>
              <Button disabled={!name.trim()} type="submit">
                Add pipeline
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
      <div className="mt-6 space-y-4">
        {loading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : (
          items.map((pipeline) => (
            <Card key={pipeline.id}>
              <CardContent className="p-5">
                <p className="font-semibold text-foreground">{pipeline.name}</p>
                <ol className="mt-3 grid gap-2 sm:grid-cols-5">
                  {pipeline.stages.map((stage) => (
                    <li className="rounded-lg border border-border p-2 text-sm" key={stage.id}>
                      {stage.position}. {stage.name}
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
