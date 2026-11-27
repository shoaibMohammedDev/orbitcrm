"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import type { IntegrationDto } from "@orbitcrm/contracts";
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

export function IntegrationsPage({ canManage }: { canManage: boolean }) {
  const [items, setItems] = useState<IntegrationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/integrations`, { credentials: "include" });
      if (!response.ok) throw new Error("load failed");
      setItems((await response.json()) as IntegrationDto[]);
    } catch {
      setError("Could not load integrations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = await fetch(`${API_BASE_URL}/integrations`, {
      body: JSON.stringify({ name: name.trim(), webhookUrl: url.trim() }),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    if (response.ok) {
      setName("");
      setUrl("");
      await load();
    } else setError("Could not create the integration. Check the webhook URL.");
  }

  async function test(id: string) {
    const response = await fetch(`${API_BASE_URL}/integrations/${id}/test`, {
      body: JSON.stringify({ event: "test.event" }),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    if (!response.ok) setError("Webhook test failed.");
  }

  return (
    <>
      <PageHeader
        description="Outbound webhooks for workspace events."
        eyebrow="Operations"
        title="Integrations"
      />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      {canManage ? (
        <Card className="mt-6">
          <CardContent className="p-5">
            <form className="grid gap-4 sm:grid-cols-3" onSubmit={create}>
              <FormField htmlFor="integration-name" label="Name" required>
                <Input
                  id="integration-name"
                  onChange={(e) => setName(e.target.value)}
                  required
                  value={name}
                />
              </FormField>
              <FormField htmlFor="integration-url" label="Webhook URL" required>
                <Input
                  id="integration-url"
                  onChange={(e) => setUrl(e.target.value)}
                  required
                  type="url"
                  value={url}
                />
              </FormField>
              <div className="flex items-end">
                <Button disabled={!name.trim() || !url.trim()} type="submit">
                  Add integration
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
      <div className="mt-6 space-y-3">
        {loading ? (
          <Skeleton className="h-32 rounded-xl" />
        ) : items.length === 0 ? (
          <Alert variant="info">No integrations configured.</Alert>
        ) : (
          items.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex items-center justify-between gap-4 p-5">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-slate-900">{item.name}</p>
                    <Badge variant={item.status === "ACTIVE" ? "success" : "neutral"}>
                      {item.status.toLowerCase()}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{item.webhookUrl}</p>
                </div>
                {canManage ? (
                  <Button onClick={() => test(item.id)} variant="secondary">
                    Send test
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </>
  );
}
