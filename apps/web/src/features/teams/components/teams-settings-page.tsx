"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import type { TeamDto } from "@orbitcrm/contracts";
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
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

export function TeamsSettingsPage({ canManage }: { canManage: boolean }) {
  const [items, setItems] = useState<TeamDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/teams`, { credentials: "include" });
      if (!response.ok) throw new Error("load failed");
      setItems((await response.json()) as TeamDto[]);
    } catch {
      setError("Could not load teams.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = await fetch(`${API_BASE_URL}/teams`, {
      body: JSON.stringify({ name: name.trim() }),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    if (response.ok) {
      setName("");
      await load();
    } else setError("Could not create the team.");
  }

  return (
    <>
      <PageHeader description="Groups of workspace members." eyebrow="Workspace" title="Teams" />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      {canManage ? (
        <Card className="mt-6">
          <CardContent className="p-5">
            <form className="flex flex-wrap items-end gap-3" onSubmit={create}>
              <FormField htmlFor="team-name" label="Team name" required>
                <Input
                  id="team-name"
                  onChange={(e) => setName(e.target.value)}
                  required
                  value={name}
                />
              </FormField>
              <Button disabled={!name.trim()} type="submit">
                Add team
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
      <div className="mt-6 space-y-3">
        {loading ? (
          <Skeleton className="h-32 rounded-xl" />
        ) : items.length === 0 ? (
          <EmptyState description="No teams created yet." title="No teams" />
        ) : (
          items.map((team) => (
            <Card key={team.id}>
              <CardContent className="p-5">
                <p className="font-semibold text-slate-900">{team.name}</p>
                <p className="mt-1 text-xs text-slate-500">{team.memberCount} members</p>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </>
  );
}
