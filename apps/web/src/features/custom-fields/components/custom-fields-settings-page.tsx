"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import { CUSTOM_FIELD_TYPES, type CustomFieldDefinitionDto } from "@orbitcrm/contracts";
import {
  Alert,
  Button,
  Card,
  CardContent,
  EmptyState,
  FormField,
  Input,
  PageHeader,
  Select,
  Skeleton,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

export function CustomFieldsSettingsPage({ canManage }: { canManage: boolean }) {
  const [items, setItems] = useState<CustomFieldDefinitionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [entityType, setEntityType] = useState("lead");
  const [key, setKey] = useState("");
  const [label, setLabel] = useState("");
  const [type, setType] = useState("TEXT");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/custom-fields?entityType=${entityType}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("load failed");
      setItems((await response.json()) as CustomFieldDefinitionDto[]);
    } catch {
      setError("Could not load custom fields.");
    } finally {
      setLoading(false);
    }
  }, [entityType]);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = await fetch(`${API_BASE_URL}/custom-fields`, {
      body: JSON.stringify({ entityType, key: key.trim(), label: label.trim(), type }),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    if (response.ok) {
      setKey("");
      setLabel("");
      await load();
    } else setError("Could not create the custom field.");
  }

  return (
    <>
      <PageHeader
        description="Define custom fields. Values are available through the API; record-form editing is not yet available."
        eyebrow="Workspace"
        title="Custom fields"
      />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      <div className="mt-6 max-w-xs">
        <Select
          aria-label="Entity type"
          onChange={(e) => setEntityType(e.target.value)}
          value={entityType}
        >
          <option value="lead">Leads</option>
          <option value="company">Companies</option>
          <option value="contact">Contacts</option>
          <option value="deal">Deals</option>
        </Select>
      </div>
      {canManage ? (
        <Card className="mt-6">
          <CardContent className="p-5">
            <form className="grid gap-4 sm:grid-cols-4" onSubmit={create}>
              <FormField htmlFor="field-key" label="Key" required>
                <Input
                  id="field-key"
                  maxLength={64}
                  onChange={(e) => setKey(e.target.value)}
                  required
                  value={key}
                />
              </FormField>
              <FormField htmlFor="field-label" label="Label" required>
                <Input
                  id="field-label"
                  maxLength={120}
                  onChange={(e) => setLabel(e.target.value)}
                  required
                  value={label}
                />
              </FormField>
              <FormField htmlFor="field-type" label="Type" required>
                <Select id="field-type" onChange={(e) => setType(e.target.value)} value={type}>
                  {CUSTOM_FIELD_TYPES.map((item) => (
                    <option key={item} value={item}>
                      {item.toLowerCase()}
                    </option>
                  ))}
                </Select>
              </FormField>
              <div className="flex items-end">
                <Button disabled={!key.trim() || !label.trim()} type="submit">
                  Add field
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
          <EmptyState description="No custom fields defined." title="No custom fields" />
        ) : (
          items.map((field) => (
            <Card key={field.id}>
              <CardContent className="p-5">
                <p className="font-semibold text-foreground">{field.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {field.key} · {field.type.toLowerCase()}
                </p>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </>
  );
}
