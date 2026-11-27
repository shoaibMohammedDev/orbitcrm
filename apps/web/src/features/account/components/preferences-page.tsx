"use client";

import { useEffect, useState, type FormEvent } from "react";

import type { UserPreferenceDto } from "@orbitcrm/contracts";
import {
  Alert,
  Button,
  Card,
  CardContent,
  Checkbox,
  FormField,
  Input,
  Label,
  PageHeader,
  Skeleton,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

export function PreferencesPage() {
  const [value, setValue] = useState<UserPreferenceDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/account/preferences`, {
          credentials: "include",
        });
        if (!response.ok) throw new Error("load failed");
        setValue((await response.json()) as UserPreferenceDto);
      } catch {
        setError("Could not load preferences.");
      }
    })();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!value) return;
    const response = await fetch(`${API_BASE_URL}/account/preferences`, {
      body: JSON.stringify(value),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "PATCH",
    });
    if (response.ok) setSaved(true);
    else setError("Could not save preferences.");
  }

  return (
    <>
      <PageHeader
        description="Personal settings for your account."
        eyebrow="Account"
        title="Preferences"
      />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      {saved ? (
        <Alert className="mt-6" variant="success">
          Preferences saved.
        </Alert>
      ) : null}
      <Card className="mt-6 max-w-xl">
        <CardContent className="p-5">
          {!value ? (
            <Skeleton className="h-48 w-full" />
          ) : (
            <form className="space-y-4" onSubmit={save}>
              <FormField htmlFor="pref-timezone" label="Timezone">
                <Input
                  id="pref-timezone"
                  onChange={(e) => setValue({ ...value, timezone: e.target.value })}
                  value={value.timezone ?? ""}
                />
              </FormField>
              <FormField htmlFor="pref-locale" label="Locale">
                <Input
                  id="pref-locale"
                  onChange={(e) => setValue({ ...value, locale: e.target.value })}
                  value={value.locale ?? ""}
                />
              </FormField>
              <div className="flex items-center gap-2">
                <Checkbox
                  checked={value.emailNotifications}
                  id="pref-email"
                  onChange={(event) =>
                    setValue({ ...value, emailNotifications: event.target.checked })
                  }
                />
                <Label htmlFor="pref-email">Receive email notifications</Label>
              </div>
              <Button type="submit">Save preferences</Button>
            </form>
          )}
        </CardContent>
      </Card>
    </>
  );
}
