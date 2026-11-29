"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import type { PasswordAuthFailure, PasswordAuthResponse } from "@orbitcrm/contracts";
import { Alert, Button, FormField, Input } from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

type MfaFormProps = {
  challenge: string | undefined;
};

export function MfaForm({ challenge }: MfaFormProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!challenge) {
      setError("Your verification session is missing. Sign in again.");
      return;
    }

    const formData = new FormData(event.currentTarget);
    const code = String(formData.get("code") ?? "").trim();
    const recoveryCode = String(formData.get("recoveryCode") ?? "").trim();

    if (!code && !recoveryCode) {
      setError("Enter a six-digit code or a recovery code.");
      return;
    }

    setPending(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/mfa/verify`, {
        body: JSON.stringify({
          challenge,
          ...(code ? { code } : {}),
          ...(recoveryCode ? { recoveryCode } : {}),
        }),
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setError((data as PasswordAuthFailure | null)?.message ?? "Verification failed.");
        return;
      }

      const result = data as PasswordAuthResponse;
      router.replace(result.redirectPath);
      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="mt-6 space-y-4" onSubmit={submit}>
      {error ? (
        <Alert role="alert" variant="danger">
          {error}
        </Alert>
      ) : null}
      <FormField
        htmlFor="mfa-code"
        hint="Six digits from your authenticator app."
        label="Authenticator code"
      >
        <Input
          autoComplete="one-time-code"
          id="mfa-code"
          inputMode="numeric"
          maxLength={6}
          name="code"
          pattern="[0-9]*"
          placeholder="123456"
        />
      </FormField>
      <FormField
        htmlFor="mfa-recovery"
        hint="Use this if you cannot access your app."
        label="Recovery code"
      >
        <Input id="mfa-recovery" name="recoveryCode" placeholder="abc123def456" />
      </FormField>
      <Button className="w-full" disabled={pending} size="lg" type="submit">
        {pending ? "Verifying…" : "Verify and sign in"}
      </Button>
    </form>
  );
}
