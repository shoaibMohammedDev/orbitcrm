"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import type { IntegrationDto, WebhookDeliveryDto } from "@orbitcrm/contracts";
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
  useToast,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

function generateSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function IntegrationsPage({ canManage }: { canManage: boolean }) {
  const { toast } = useToast();
  const [items, setItems] = useState<IntegrationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [deliveries, setDeliveries] = useState<WebhookDeliveryDto[] | null>(null);
  const [deliveriesFor, setDeliveriesFor] = useState<string | null>(null);
  const [loadingDeliveries, setLoadingDeliveries] = useState(false);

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
    setError(null);
    const token = secret.trim() || generateSecret();
    const response = await fetch(`${API_BASE_URL}/integrations`, {
      body: JSON.stringify({ name: name.trim(), token, webhookUrl: url.trim() }),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    if (response.ok) {
      setName("");
      setUrl("");
      setSecret("");
      setCreatedSecret(token);
      await load();
      toast("Integration created. Copy the signing secret now.", "success");
    } else {
      setError("Could not create the integration. Check the webhook URL.");
      toast("Could not create the integration.", "error");
    }
  }

  async function showDeliveries(id: string) {
    if (deliveriesFor === id) {
      setDeliveriesFor(null);
      setDeliveries(null);
      return;
    }

    setDeliveriesFor(id);
    setDeliveries(null);
    setLoadingDeliveries(true);
    try {
      const response = await fetch(`${API_BASE_URL}/integrations/${id}/deliveries`, {
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("Could not load deliveries.");
      }
      setDeliveries((await response.json()) as WebhookDeliveryDto[]);
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "Could not load deliveries.", "error");
    } finally {
      setLoadingDeliveries(false);
    }
  }

  async function test(id: string) {
    const response = await fetch(`${API_BASE_URL}/integrations/${id}/test`, {
      body: JSON.stringify({ event: "test.event" }),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });

    if (!response.ok) {
      setError("Webhook test failed.");
      toast("Webhook test failed.", "error");
      return;
    }

    const delivery = (await response.json()) as { error?: string | null; status?: string };
    if (delivery.status === "FAILED") {
      toast(delivery.error ?? "The test delivery could not be queued.", "error");
    } else {
      toast("Test delivery queued.", "success");
    }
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
      {createdSecret ? (
        <Alert className="mt-6" role="status" variant="warning">
          <div className="space-y-1">
            <p className="font-semibold">Copy this signing secret now.</p>
            <code className="block rounded bg-surface px-2 py-1 text-xs break-all text-foreground">
              {createdSecret}
            </code>
            <p className="text-xs">It is encrypted at rest and will not be shown again.</p>
            <Button onClick={() => setCreatedSecret(null)} size="sm" variant="secondary">
              I have copied it
            </Button>
          </div>
        </Alert>
      ) : null}
      {canManage ? (
        <Card className="mt-6">
          <CardContent className="p-5">
            <form className="grid gap-4 sm:grid-cols-2" onSubmit={create}>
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
              <FormField
                hint="Used to HMAC-sign deliveries. Leave blank to generate one; copy it after saving."
                htmlFor="integration-secret"
                label="Signing secret"
              >
                <Input
                  autoComplete="new-password"
                  id="integration-secret"
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder="Leave blank to generate"
                  value={secret}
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
              <CardContent className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-foreground">{item.name}</p>
                      <Badge variant={item.status === "ACTIVE" ? "success" : "neutral"}>
                        {item.status.toLowerCase()}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{item.webhookUrl}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={() => void showDeliveries(item.id)} variant="ghost">
                      Deliveries
                    </Button>
                    {canManage ? (
                      <Button onClick={() => void test(item.id)} variant="secondary">
                        Send test
                      </Button>
                    ) : null}
                  </div>
                </div>
                {deliveriesFor === item.id ? (
                  <div className="mt-4 border-t border-border pt-3">
                    {loadingDeliveries ? (
                      <Skeleton className="h-16 w-full" />
                    ) : !deliveries || deliveries.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No deliveries yet.</p>
                    ) : (
                      <ul className="space-y-2">
                        {deliveries.map((delivery) => (
                          <li
                            className="flex flex-wrap items-center justify-between gap-2 text-sm"
                            key={delivery.id}
                          >
                            <span className="text-foreground">
                              {delivery.event}
                              <span className="ml-2 text-xs text-muted-foreground">
                                {new Date(delivery.createdAt).toLocaleString()}
                              </span>
                            </span>
                            <span className="flex items-center gap-2">
                              <Badge variant={delivery.status === "FAILED" ? "danger" : "neutral"}>
                                {delivery.status.toLowerCase()}
                              </Badge>
                              {delivery.responseCode ? (
                                <span className="text-xs text-muted-foreground">
                                  HTTP {delivery.responseCode}
                                </span>
                              ) : null}
                            </span>
                            {delivery.error ? (
                              <span className="w-full text-xs text-danger">{delivery.error}</span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </>
  );
}
