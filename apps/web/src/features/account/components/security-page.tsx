"use client";

import { useState, type FormEvent } from "react";

import { Alert, Button, Card, CardContent, FormField, Input, PageHeader } from "@orbitcrm/ui";

import { MfaSettings } from "@/features/account/components/mfa-settings";
import { AuthErrorNotice } from "@/features/auth/components/auth-error-notice";
import { GoogleSignInButton } from "@/features/auth/components/google-sign-in-button";
import { API_BASE_URL } from "@/lib/api-base-url";

type SecurityPageProps = {
  errorCode: string | string[] | undefined;
};

export function SecurityPage({ errorCode }: SecurityPageProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const response = await fetch(`${API_BASE_URL}/account/password`, {
        body: JSON.stringify({ currentPassword, newPassword }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });
      if (!response.ok) throw new Error("change failed");
      setCurrentPassword("");
      setNewPassword("");
      setSaved(true);
    } catch {
      setError("Could not change your password. Check your current password and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        description="Manage how you sign in and keep your account secure."
        eyebrow="Account"
        title="Security"
      />
      <AuthErrorNotice code={errorCode} title="Could not link Google" />
      {error ? (
        <Alert className="mt-6" role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      {saved ? (
        <Alert className="mt-6" variant="success">
          Password changed.
        </Alert>
      ) : null}
      <Card className="mt-6 max-w-lg">
        <CardContent className="p-5">
          <form className="space-y-4" onSubmit={submit}>
            <FormField htmlFor="current-password" label="Current password" required>
              <Input
                id="current-password"
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                type="password"
                value={currentPassword}
              />
            </FormField>
            <FormField htmlFor="new-password" label="New password" required>
              <Input
                id="new-password"
                minLength={8}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                type="password"
                value={newPassword}
              />
            </FormField>
            <Button disabled={saving || !currentPassword || newPassword.length < 8} type="submit">
              {saving ? "Changing…" : "Change password"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <MfaSettings />

      <Card className="mt-6 max-w-lg">
        <CardContent className="p-5">
          <h2 className="text-base font-semibold text-foreground">Linked accounts</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Link Google to use it for sign-in. The Google email must match this account.
          </p>
          <div className="mt-4 max-w-xs">
            <GoogleSignInButton intent="link" />
          </div>
        </CardContent>
      </Card>
    </>
  );
}
