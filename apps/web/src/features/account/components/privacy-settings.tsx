"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Alert, Button, Card, CardContent, FormField, Input, PageHeader } from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

export function PrivacySettings() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"export" | "delete" | null>(null);

  async function downloadData() {
    setBusy("export");
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/account/export`, { credentials: "include" });

      if (!response.ok) {
        throw new Error("export failed");
      }

      const blob = new Blob([await response.text()], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "orbitcrm-account-export.json";
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Could not export your data. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function deleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("delete");
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/account?confirm=true`, {
        body: JSON.stringify({ password: password || undefined }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "DELETE",
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(data?.message ?? "delete failed");
      }

      router.replace("/login");
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error && cause.message !== "delete failed"
          ? cause.message
          : "Could not delete your account. Check your password and try again.",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card className="mt-6 max-w-lg">
      <CardContent className="p-5">
        <PageHeader
          description="Download your account data or permanently close your account."
          eyebrow="Account"
          title="Privacy and data"
        />

        {error ? (
          <Alert className="mt-4" role="alert" variant="danger">
            {error}
          </Alert>
        ) : null}

        <Button
          className="mt-4"
          disabled={busy !== null}
          onClick={downloadData}
          variant="secondary"
        >
          {busy === "export" ? "Preparing…" : "Download my data"}
        </Button>

        <form className="mt-6 space-y-3 border-t border-slate-100 pt-5" onSubmit={deleteAccount}>
          <FormField
            hint="Leave blank if you signed up with Google."
            htmlFor="delete-password"
            label="Current password"
          >
            <Input
              autoComplete="current-password"
              id="delete-password"
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              value={password}
            />
          </FormField>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              checked={confirmed}
              className="size-4"
              onChange={(event) => setConfirmed(event.target.checked)}
              required
              type="checkbox"
            />
            I understand this permanently deletes my account and personal workspaces.
          </label>
          <Button disabled={busy !== null || !confirmed} type="submit" variant="danger">
            {busy === "delete" ? "Deleting…" : "Delete account"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
