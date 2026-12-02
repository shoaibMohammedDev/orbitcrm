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
  Select,
  Skeleton,
} from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";
import { useTheme } from "@/providers/theme-provider";

export function PreferencesPage() {
  const { setTheme, theme } = useTheme();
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
              <FormField htmlFor="pref-theme" label="Theme">
                <Select
                  id="pref-theme"
                  onChange={(event) => setTheme(event.target.value as "light" | "dark" | "system")}
                  value={theme}
                >
                  <option value="system">Match system</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </Select>
              </FormField>
              <FormField
                hint="Stored on your account. Used by scheduling and email formatting as those features land."
                htmlFor="pref-timezone"
                label="Timezone"
              >
                <Input
                  id="pref-timezone"
                  onChange={(e) => setValue({ ...value, timezone: e.target.value })}
                  placeholder="America/New_York"
                  value={value.timezone ?? ""}
                />
              </FormField>
              <FormField
                hint="Stored on your account. Used for date/number formatting as those features land."
                htmlFor="pref-locale"
                label="Locale"
              >
                <Input
                  id="pref-locale"
                  onChange={(e) => setValue({ ...value, locale: e.target.value })}
                  placeholder="en-US"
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
